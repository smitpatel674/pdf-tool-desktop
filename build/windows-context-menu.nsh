!macro customInstall
  ; Register cascading "FolioVault PDF Tools" right-click context menu for .pdf files (HKCU - no admin required)
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault" "MUIVerb" "FolioVault PDF Tools"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault" "SubCommands" ""
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault" "Icon" "$INSTDIR\FolioVault.exe,0"

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\01_edit" "MUIVerb" "Edit PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\01_edit" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\01_edit\command" "" '"$INSTDIR\FolioVault.exe" --action=edit "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\02_merge" "MUIVerb" "Merge PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\02_merge" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\02_merge\command" "" '"$INSTDIR\FolioVault.exe" --action=merge "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\03_split" "MUIVerb" "Split PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\03_split" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\03_split\command" "" '"$INSTDIR\FolioVault.exe" --action=split "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\04_compress" "MUIVerb" "Compress PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\04_compress" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\04_compress\command" "" '"$INSTDIR\FolioVault.exe" --action=compress "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\05_organize" "MUIVerb" "Organize PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\05_organize" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\05_organize\command" "" '"$INSTDIR\FolioVault.exe" --action=organize "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\06_rotate" "MUIVerb" "Rotate PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\06_rotate" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\06_rotate\command" "" '"$INSTDIR\FolioVault.exe" --action=rotate "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\07_pdf_to_images" "MUIVerb" "PDF to JPG / PNG"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\07_pdf_to_images" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\07_pdf_to_images\command" "" '"$INSTDIR\FolioVault.exe" --action=pdf-to-images "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\08_watermark" "MUIVerb" "Add Watermark"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\08_watermark" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\08_watermark\command" "" '"$INSTDIR\FolioVault.exe" --action=watermark "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\09_page_numbers" "MUIVerb" "Add Page Numbers"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\09_page_numbers" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\09_page_numbers\command" "" '"$INSTDIR\FolioVault.exe" --action=page-numbers "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\10_protect" "MUIVerb" "Protect PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\10_protect" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\10_protect\command" "" '"$INSTDIR\FolioVault.exe" --action=protect "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\11_unlock" "MUIVerb" "Remove PDF Password"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\11_unlock" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\11_unlock\command" "" '"$INSTDIR\FolioVault.exe" --action=unlock "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\12_viewer" "MUIVerb" "Open in PDF Viewer"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\12_viewer" "Icon" "$INSTDIR\FolioVault.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault\shell\12_viewer\command" "" '"$INSTDIR\FolioVault.exe" --action=viewer "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault"
!macroend
