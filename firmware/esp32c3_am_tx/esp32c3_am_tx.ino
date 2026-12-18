#include <Arduino.h>
#include <esp_arduino_version.h>
#include <esp32-hal-rgb-led.h>
#include <driver/ledc.h>
#include <soc/ledc_reg.h>
#ifndef CONFIG_IDF_TARGET_ESP32C3
#error Select ESP32C3 Dev Module
#endif
#if defined(ESP_ARDUINO_VERSION_MAJOR) && (ESP_ARDUINO_VERSION_MAJOR >= 3)
#define CORE3 1
#else
#define CORE3 0
#endif

constexpr int RF_PIN=4, RF_LEDC_CH=0, LED_PIN=8;
constexpr uint32_t SIZE=4096;
static uint8_t ringBuf[SIZE], table[255];
static volatile uint32_t head=0,tail=0,underruns=0,overruns=0;
static volatile uint8_t mode=1,level=0,lastSample=127,fadeFrom=127,fadeLeft=0;
static volatile bool running=false, primed=false;
static uint8_t bits=5, depth=90;
static uint16_t freq=1000;
static bool attached=false;
static uint8_t toneSamples[]={127,202,248,248,202,127,52,6,6,52};
static hw_timer_t *clock10k;
static portMUX_TYPE guard=portMUX_INITIALIZER_UNLOCKED;

// -----------------------------------------------------------------------------
// LED audio visualizer
// Audio remains 8-bit unsigned PCM at 10 kHz. The RF ISR never performs FFT,
// floating-point DSP, allocation, or LED I/O. The main loop analyzes one
// 512-sample frame (51.2 ms) while the RF sample path remains unchanged.
// -----------------------------------------------------------------------------
constexpr uint16_t LED_FFT_N=512;
constexpr uint16_t LED_FFT_BINS=LED_FFT_N/2;
static uint8_t ledSamples[LED_FFT_N];
static uint16_t ledSampleCount=0;
static bool ledFrameReady=false;
static float fftReal[LED_FFT_N], fftImag[LED_FFT_N];
static float hannWindow[LED_FFT_N];
static float previousMagnitude[LED_FFT_BINS+1];
static bool havePreviousSpectrum=false;
static float fluxAverage=0.08f;
static float agcGain=1.0f;
static float noiseFloor=2.0f;
static uint8_t ledTargetR=0, ledTargetG=0, ledTargetB=0;
static uint32_t ledFlashUntil=0;
static bool audioSpectrumReady=false;

static inline float clampFloat(float x,float lo,float hi){
  return x<lo?lo:(x>hi?hi:x);
}

void initLedAnalyzer(){
  for(uint16_t i=0;i<LED_FFT_N;i++){
    hannWindow[i]=0.5f-0.5f*cosf((2.0f*PI*i)/(LED_FFT_N-1));
  }
  ledSampleCount=0;
  ledFrameReady=false;
  havePreviousSpectrum=false;
  fluxAverage=0.08f;
  agcGain=1.0f;
  noiseFloor=2.0f;
  ledTargetR=ledTargetG=ledTargetB=0;
  ledFlashUntil=0;
  audioSpectrumReady=false;
}

void resetLedFrame(){
  ledSampleCount=0;
  ledFrameReady=false;
  havePreviousSpectrum=false;
  fluxAverage=0.08f;
  ledTargetR=ledTargetG=ledTargetB=0;
  ledFlashUntil=0;
  audioSpectrumReady=false;
}

// 50% overlap: keep the newest half-frame for the next FFT window.
void finishLedFrame(){
  for(uint16_t i=0;i<LED_FFT_N/2;i++)
    ledSamples[i]=ledSamples[i+LED_FFT_N/2];
  ledSampleCount=LED_FFT_N/2;
  ledFrameReady=false;
}

// In-place radix-2 Cooley-Tukey FFT. Called only from loop(), never from ISR.
void runLedFft(){
  uint16_t j=0;
  for(uint16_t i=1;i<LED_FFT_N;i++){
    uint16_t bit=LED_FFT_N>>1;
    while(j&bit){j^=bit;bit>>=1;}
    j^=bit;
    if(i<j){
      float tr=fftReal[i];fftReal[i]=fftReal[j];fftReal[j]=tr;
      float ti=fftImag[i];fftImag[i]=fftImag[j];fftImag[j]=ti;
    }
  }
  for(uint16_t len=2;len<=LED_FFT_N;len<<=1){
    float angle=-2.0f*PI/len;
    float wLenR=cosf(angle),wLenI=sinf(angle);
    for(uint16_t base=0;base<LED_FFT_N;base+=len){
      float wr=1.0f,wi=0.0f;
      for(uint16_t k=0;k<len/2;k++){
        uint16_t even=base+k,odd=even+len/2;
        float vr=fftReal[odd]*wr-fftImag[odd]*wi;
        float vi=fftReal[odd]*wi+fftImag[odd]*wr;
        float ur=fftReal[even],ui=fftImag[even];
        fftReal[even]=ur+vr;
        fftImag[even]=ui+vi;
        fftReal[odd]=ur-vr;
        fftImag[odd]=ui-vi;
        float nextWr=wr*wLenR-wi*wLenI;
        wi=wr*wLenI+wi*wLenR;
        wr=nextWr;
      }
    }
  }
}

void processLedFrame(){
  if(!ledFrameReady)return;

  float mean=0.0f;
  for(uint16_t i=0;i<LED_FFT_N;i++)mean+=ledSamples[i];
  mean/=LED_FFT_N;

  float sumSquares=0.0f;
  for(uint16_t i=0;i<LED_FFT_N;i++){
    float centered=(float)ledSamples[i]-mean;
    sumSquares+=centered*centered;
    fftReal[i]=centered*hannWindow[i];
    fftImag[i]=0.0f;
  }
  float rms=sqrtf(sumSquares/LED_FFT_N);

  // Adaptive noise floor: fast enough to follow silence, slow enough not to
  // mistake the body of a spoken syllable for background noise.
  if(rms<noiseFloor*1.6f)noiseFloor+=0.025f*(rms-noiseFloor);
  else noiseFloor+=0.0015f*(rms-noiseFloor);
  noiseFloor=clampFloat(noiseFloor,0.8f,24.0f);

  float signalRms=rms-noiseFloor*1.35f;
  if(signalRms<2.0f){
    ledTargetR=ledTargetG=ledTargetB=0;
    audioSpectrumReady=true;
    havePreviousSpectrum=false;
    finishLedFrame();
    return;
  }

  // Slow-release / fast-attack AGC keeps quiet and loud sources visible.
  float desiredGain=clampFloat(24.0f/signalRms,0.45f,8.0f);
  float agcRate=(desiredGain<agcGain)?0.24f:0.035f;
  agcGain+=agcRate*(desiredGain-agcGain);
  float brightness=clampFloat(signalRms*agcGain*2.35f,0.0f,88.0f);

  runLedFft();

  // Four perceptual voice bands. At 10 kHz / 512 points, each bin is 19.53 Hz.
  // Bass: 80-250 Hz; body: 250-700 Hz; presence: 700-2000 Hz;
  // sibilance/air: 2000-4800 Hz.
  float bandBass=0.0f,bandBody=0.0f,bandPresence=0.0f,bandAir=0.0f;
  float currentMagnitudeSum=0.0f,positiveFlux=0.0f;
  for(uint16_t bin=3;bin<=245;bin++){
    float power=fftReal[bin]*fftReal[bin]+fftImag[bin]*fftImag[bin];
    float magnitude=sqrtf(power);
    currentMagnitudeSum+=magnitude;
    if(havePreviousSpectrum && magnitude>previousMagnitude[bin])
      positiveFlux+=magnitude-previousMagnitude[bin];
    previousMagnitude[bin]=magnitude;

    if(bin>=5 && bin<=12)bandBass+=power;
    else if(bin>=13 && bin<=35)bandBody+=power;
    else if(bin>=36 && bin<=102)bandPresence+=power;
    else if(bin>=103 && bin<=245)bandAir+=power;
  }

  if(havePreviousSpectrum){
    float flux=positiveFlux/(currentMagnitudeSum+0.0001f);
    if(flux>0.20f && flux>(fluxAverage*1.8f+0.045f))
      ledFlashUntil=millis()+65;
    fluxAverage=0.92f*fluxAverage+0.08f*flux;
  }else{
    havePreviousSpectrum=true;
  }

  // Map the four bands onto one RGB LED. High-frequency sibilance contributes
  // to red+blue (magenta); this makes fricatives distinct from voiced vowels.
  float bass=sqrtf(bandBass);
  float body=sqrtf(bandBody);
  float presence=sqrtf(bandPresence);
  float air=sqrtf(bandAir);
  float redWeight=bass+0.70f*air;
  float greenWeight=body+0.12f*bass;
  float blueWeight=presence+0.90f*air;
  float maxWeight=fmaxf(redWeight,fmaxf(greenWeight,blueWeight));

  if(maxWeight>0.0001f && brightness>0.0f){
    ledTargetR=(uint8_t)clampFloat(brightness*redWeight/maxWeight,0.0f,100.0f);
    ledTargetG=(uint8_t)clampFloat(brightness*greenWeight/maxWeight,0.0f,100.0f);
    ledTargetB=(uint8_t)clampFloat(brightness*blueWeight/maxWeight,0.0f,100.0f);
  }else{
    ledTargetR=ledTargetG=ledTargetB=0;
  }

  audioSpectrumReady=true;
  finishLedFrame();
}

// LEDC fundamental magnitude is proportional to sin(pi * duty / period).
void lookup(){
  for(int i=0;i<255;i++){
    float a=0.5f*(1.0f+(i-127)*depth/12700.0f);
    table[i]=lroundf(asinf(constrain(a,0.0f,1.0f))*(1U<<bits)/PI);
  }
}
void ARDUINO_ISR_ATTR sampleTick(){
  static uint8_t phase=0;
  portENTER_CRITICAL_ISR(&guard);
  if(running && mode!=2){
    uint8_t s=127;
    if(mode==1){
      s=toneSamples[phase];if(++phase==10)phase=0;
    }else{
      if(!primed && head-tail>=400){primed=true;fadeLeft=50;fadeFrom=127;}
      if(primed && head!=tail){s=ringBuf[tail&(SIZE-1)];tail=tail+1;}
      else if(primed){primed=false;underruns=underruns+1;}
    }
    // Five-millisecond interpolation at source changes and USB re-prime.
    if(fadeLeft){
      uint32_t k=fadeLeft;
      s=(k*fadeFrom+(50-k)*s+25)/50;
      fadeLeft=k-1;
    }
    lastSample=s;
    level=(s>127?s-127:127-s);
    // No Arduino pin lookup, allocation or driver lock inside the ISR.
    REG_WRITE(LEDC_LSCH0_DUTY_REG,uint32_t(table[s])<<4);
    REG_SET_BIT(LEDC_LSCH0_CONF1_REG,LEDC_DUTY_START_LSCH0);
    REG_SET_BIT(LEDC_LSCH0_CONF0_REG,LEDC_PARA_UP_LSCH0);
  }
  portEXIT_CRITICAL_ISR(&guard);
}
void stopClockOutput(){
  portENTER_CRITICAL(&guard);running=false;portEXIT_CRITICAL(&guard);
}
void writeDuty(uint32_t n){
  if(!attached)return;
#if CORE3
  ledcWrite(RF_PIN,n);
#else
  ledcWrite(RF_LEDC_CH,n);
#endif
}
void tune(uint16_t khz){
  stopClockOutput();writeDuty(0);
  if(attached){
#if CORE3
    ledcDetach(RF_PIN);
#else
    ledcDetachPin(RF_PIN);
#endif
    attached=false;
  }
  freq=khz;
  uint32_t hz=1000UL*khz, actual=0;
  for(int b=khz<=625?6:khz<=1250?5:4;b>=1;--b){
#if CORE3
    // First and only LEDC allocation on C3 takes channel 0.
    if(!ledcAttach(RF_PIN,hz,b))continue;
    ledcWrite(RF_PIN,0);
    actual=ledc_get_freq(LEDC_LOW_SPEED_MODE,LEDC_TIMER_0);
    if(!actual){ledcDetach(RF_PIN);continue;}
#else
    actual=ledcSetup(RF_LEDC_CH,hz,b);
    if(!actual)continue;
    ledcAttachPin(RF_PIN,RF_LEDC_CH);
#endif
    bits=b;attached=true;break;
  }
  if(!attached){pinMode(RF_PIN,OUTPUT);digitalWrite(RF_PIN,LOW);Serial.println("RF ERROR");return;}
  lookup();writeDuty(mode==2?0:table[127]);running=true;
  Serial.printf("RF READY: target=%lu, actual=%lu, res=%u\n",(unsigned long)hz,(unsigned long)actual,bits);
}
void command(uint8_t cmd,uint8_t a,uint8_t b){
  uint16_t n=(a<<8)|b;
  if(cmd=='P' && !n)Serial.print("AM_STUDIO_READY\n");
  if(cmd=='F' && n>=550 && n<=1600)tune(n);
  if(cmd=='M' && a<=2 && b==0){
    stopClockOutput();fadeFrom=mode==2?127:lastSample;fadeLeft=50;mode=a;head=0;tail=0;primed=false;level=0;
    resetLedFrame();
    writeDuty(mode==2?0:table[fadeFrom]);running=attached;
  }
  if(cmd=='D' && a<=100 && b==0){
    stopClockOutput();depth=a;lookup();running=attached;
  }
}
void parseByte(uint8_t v){
  static uint8_t pos=0,cmd,a;
  if(pos==1){cmd=v;pos=2;}
  else if(pos==2){a=v;pos=3;}
  else if(pos==3){command(cmd,a,v);pos=0;}
  else if(v==255)pos=1;
  else if(mode==0){
    if(head-tail<SIZE){ringBuf[head&(SIZE-1)]=v;head=head+1;}
    else overruns=overruns+1;

    // Separate best-effort LED analysis tap. It never changes the RF ring buffer.
    if(!ledFrameReady && ledSampleCount<LED_FFT_N){
      ledSamples[ledSampleCount++]=v;
      if(ledSampleCount==LED_FFT_N)ledFrameReady=true;
    }
  }
}
void setup(){
  Serial.setRxBufferSize(4096);Serial.begin(921600);
  initLedAnalyzer();
#if CORE3
  ledcSetClockSource(LEDC_USE_XTAL_CLK);
  clock10k=timerBegin(1000000);
#else
  clock10k=timerBegin(0,80,true);
#endif
  if(!clock10k){Serial.println("TIMER ERROR");return;}
  tune(freq);
#if CORE3
  timerAttachInterrupt(clock10k,&sampleTick);
  timerAlarm(clock10k,100,true,0);
#else
  timerAttachInterrupt(clock10k,&sampleTick,true);
  timerAlarmWrite(clock10k,100,true);timerAlarmEnable(clock10k);
#endif
}
void loop(){
  static uint32_t ledAt=0,reportAt=0;
  static uint8_t peak=0;
  static float smoothR=0.0f,smoothG=0.0f,smoothB=0.0f;
  while(Serial.available())parseByte(Serial.read());

  // FFT is deliberately outside sampleTick() to protect the 10 kHz RF timing.
  if(ledFrameReady)processLedFrame();

  uint8_t v=level;if(v>peak)peak=v;
  uint32_t now=millis();
  if(now-ledAt>=40){
    ledAt=now;
    uint8_t r=0,g=0,b=0;
    if(!attached){
      r=8;g=0;b=0;
    }else if(mode==2){
      r=0;g=0;b=5;
    }else if(mode==1){
      // Built-in 1 kHz test tone: retain a simple warm activity indicator.
      r=(uint8_t)(peak*0.48f);g=(uint8_t)(peak*0.18f);b=5;
    }else{
      smoothR+=(ledTargetR-smoothR)*0.42f;
      smoothG+=(ledTargetG-smoothG)*0.42f;
      smoothB+=(ledTargetB-smoothB)*0.42f;
      if((int32_t)(ledFlashUntil-now)>0){r=72;g=72;b=72;}
      else if(audioSpectrumReady){
        r=(uint8_t)clampFloat(smoothR,0.0f,100.0f);
        g=(uint8_t)clampFloat(smoothG,0.0f,100.0f);
        b=(uint8_t)clampFloat(smoothB,0.0f,100.0f);
      }else{
        r=0;g=0;b=3;
      }
    }
#if CORE3
    rgbLedWrite(LED_PIN,r,g,b);
#else
    neopixelWrite(LED_PIN,r,g,b);
#endif
    peak=0;
  }
  if(now-reportAt>=250){
    reportAt=now;
    Serial.printf("BUF %lu %lu %lu\n",(unsigned long)(head-tail),(unsigned long)underruns,(unsigned long)overruns);
  }
  delay(1);
}
