# Publish AM Studio to GitHub with Git CLI

## 1. Create an empty GitHub repository

Create a repository named `AM-Studio`. For the first upload, keep it **Private** until the license and third-party asset checks are complete. Do not initialize it with a README, `.gitignore`, or license because those files already exist locally.

## 2. Initialize and review the local repository

From PowerShell, change to the project root:

```powershell
cd "C:\path\to\AM-Studio"
git init -b main
git status --short
```

Review the file list. Confirm that `.amenv`, `build`, `dist`, `redist`, `release`, installers, logs, private audio, secrets, and local configuration are not included.

Then commit:

```powershell
git add .
git status --short
git diff --cached --stat
git commit -m "Initial commit: AM Studio"
```

## 3. Connect and push

Replace the URL with the repository URL shown by GitHub:

```powershell
git remote add origin https://github.com/USERNAME/AM-Studio.git
git push -u origin main
```

If Git asks you to authenticate, use the browser-based Git Credential Manager flow or a supported token. Do not enter your GitHub account password as a Git password.

## 4. Publish a release

After completing `docs/RELEASE_CHECKLIST.md`:

```powershell
git tag -a v1.0.0 -m "AM Studio v1.0.0"
git push origin v1.0.0
```

Create a GitHub Release for tag `v1.0.0` and upload `AM_Studio_Setup_x64.exe` as a release asset. Do not commit generated installers or build folders into the source repository.

## 5. Push future changes

```powershell
git add .
git commit -m "Describe the change"
git push
```

Use focused commits and meaningful messages. Keep firmware and desktop-app changes synchronized when the serial protocol changes.
