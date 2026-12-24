!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.eyerescue.app"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Eye Rescue"
!macroend
