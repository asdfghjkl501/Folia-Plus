Unicode true
Name "Folia Plus"
OutFile "Folia-Plus-0.8.4-Native-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Folia Plus Native"
SetCompressor /FINAL zlib
ShowInstDetails show
Page directory
Page instfiles
Section "Folia Plus"
 SetOutPath "$INSTDIR"
 File /r "Folia-Plus-Native\*.*"
 IfErrors errors
 CreateShortCut "$DESKTOP\Folia Plus Native.lnk" "$INSTDIR\Folia Plus.exe" "" "$INSTDIR\Folia Plus.exe" 0
 Goto done
 errors:
 MessageBox MB_OK|MB_ICONSTOP "安装未完成，请退出正在运行的 Folia Plus 再试。"
 Abort
 done:
SectionEnd
