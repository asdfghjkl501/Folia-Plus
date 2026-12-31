
Unicode true
Name "Folia Plus"
OutFile "Folia-Plus-0.8.4-Windows-x64-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Folia Plus"
SetCompressor /FINAL zlib
ShowInstDetails show
Page directory
Page instfiles
Section "Folia Plus"
 SetOutPath "$INSTDIR"
 File /r "Folia-Plus\*.*"
 CreateShortCut "$DESKTOP\Folia Plus.lnk" "$INSTDIR\Folia Plus.exe" "" "$INSTDIR\Folia Plus.exe" 0
SectionEnd

