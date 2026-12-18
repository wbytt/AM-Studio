# AM Studio · 中波电台

用一块 ESP32-C3 和一台矿石收音机，演示声音如何调制到中波载波上，又如何从包络中还原。

**[下载 Windows x64 安装包](https://github.com/wbytt/AM-Studio/releases/tag/v0.1.0)**　·　[硬件与引脚](docs/HARDWARE.md)　·　[刷写固件](docs/FIRMWARE_FLASHING.md)　·　[English](docs/README_EN.md)

![AM Studio 胡桃木面板，1000 kHz 载波、90% 调制深度与朱红色检波包络](docs/media/studio.png)

*界面预览使用模拟音频。屏幕上的载波周期经过压缩，检波线是原理示意，并非收音机回传的测量值。*

## 第一次演示

1. **装好桌面端。** 在 Windows 10/11 x64 上运行 [AM_Studio_Setup_x64.exe](https://github.com/wbytt/AM-Studio/releases/download/v0.1.0/AM_Studio_Setup_x64.exe)。无需 Python。离线演示前请确认已安装 .NET Framework 4.8 和 [WebView2 Evergreen x64](https://developer.microsoft.com/microsoft-edge/webview2/)。缺少 WebView2 时安装器需要联网。
2. **单独刷写开发板。** 退出 AM Studio 和串口监视器，用 Arduino IDE 打开 [esp32c3_am_tx.ino](firmware/esp32c3_am_tx/esp32c3_am_tx.ino)。本项目使用 ESP32C3 Dev Module、4 MB Flash、USB CDC On Boot Disabled。按[刷写指南](docs/FIRMWARE_FLASHING.md)选择 USB-UART 端口。
3. **用测试音找台。** 关闭串口监视器，启动 AM Studio，确认右上角显示已连接。先用 1000 kHz 和 1 kHz 测试音调好收音机，再切换到本地音乐。显示“未连接 · 预览”时只能看界面。
4. **对照原声与包络。** 先将调制深度降到 0%，再推到 90%。观察载波上下边缘的变化，点「提取声音」，将还原曲线与左下角的基带波形对照。

> 仅限符合当地规定的受控近场实验。结束时先停止发射，再断开开发板供电。上电默认启动测试音。

## 讲台上怎么用

| 场景 | 操作 |
| --- | --- |
| 避免通知声混入 | 选「本地音乐」，拖入 WAV 或 MP3。音频直接发往板端，电脑扬声器不会播放这一路。 |
| 边讲边演示 | 切到麦克风；播放视频时可切到系统声音。在设置里选择对应设备。 |
| 切回幻灯片 | 拖动画中画到投影屏，调整右下角并锁定。按 **F9** 显示或隐藏，也可切全屏。默认隐藏时静音。 |
| 定格波形 | 右上角暂停只冻结图像。播放器暂停只停曲目。要关闭载波，请点「停止发射」。 |
| 串口连不上 | 退出占用 COM 口的程序，在设置里重扫或手选。运行安装目录下的 `Check_PC.bat`，日志位于 `%LOCALAPPDATA%\AM_Studio`。 |

## 信号路径

```mermaid
flowchart LR
  A["本地音乐 · 系统声音 · 麦克风"] --> B["Windows<br/>10 kHz 单声道 PCM"]
  B -->|"USB 串口 · 921600 bps"| C["ESP32-C3"]
  T["板载 1 kHz 测试音"] --> C
  C --> D["GPIO4 · LEDC 调幅"]
  D -.-> E["矿石收音机检波"]
  C --> F["GPIO8 · RGB 指示灯"]
```

可调范围为 **550–1600 kHz**。当前固件源码还包含实验性的 [512 点 FFT 灯效](firmware/esp32c3_am_tx/LED_VISUALIZER_UPDATE.md)，用一颗 WS2812 表示声音的频段和瞬态变化。该版本的灯效仍待目标板验证。

## 开发与维护

[构建 Windows 安装包](docs/BUILDING.md) · [串口协议](docs/SERIAL_PROTOCOL.md) · [更新记录](CHANGELOG.md) · [贡献指南](.github/CONTRIBUTING.md) · [发布检查](docs/RELEASE_CHECKLIST.md)

桌面端代码在 [app](app/)，固件在 [firmware](firmware/)。早期界面方案收在 [原型档案](docs/prototypes/)，不随桌面应用安装。

本项目采用 [MIT 许可证](LICENSE)。第三方依赖和运行库沿用各自的许可条款。
