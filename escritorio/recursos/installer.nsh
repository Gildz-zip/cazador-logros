; Al desinstalar de verdad (no al actualizar) se quita el arranque con Windows y el enlace cazador://
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.gildz.cazadorlogros"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "com.gildz.cazadorlogros"
    DeleteRegKey HKCU "Software\Classes\cazador"
  ${endIf}
!macroend
