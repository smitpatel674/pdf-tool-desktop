!macro customInstall
  ; Remove any legacy FolioVault Explorer shell entry before registering VaultPDF
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault"

  ; Register cascading "VaultPDF PDF Tools" right-click context menu for .pdf files (HKCU - no admin required)
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF" "MUIVerb" "VaultPDF PDF Tools"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF" "SubCommands" ""
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF" "Icon" "$INSTDIR\VaultPDF.exe,0"

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\01_edit" "MUIVerb" "Edit PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\01_edit" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\01_edit\command" "" '"$INSTDIR\VaultPDF.exe" --action=edit "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\02_merge" "MUIVerb" "Merge PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\02_merge" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\02_merge\command" "" '"$INSTDIR\VaultPDF.exe" --action=merge "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\03_split" "MUIVerb" "Split PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\03_split" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\03_split\command" "" '"$INSTDIR\VaultPDF.exe" --action=split "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\04_compress" "MUIVerb" "Compress PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\04_compress" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\04_compress\command" "" '"$INSTDIR\VaultPDF.exe" --action=compress "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\05_organize" "MUIVerb" "Organize PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\05_organize" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\05_organize\command" "" '"$INSTDIR\VaultPDF.exe" --action=organize "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\06_rotate" "MUIVerb" "Rotate PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\06_rotate" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\06_rotate\command" "" '"$INSTDIR\VaultPDF.exe" --action=rotate "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\07_pdf_to_images" "MUIVerb" "PDF to JPG"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\07_pdf_to_images" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\07_pdf_to_images\command" "" '"$INSTDIR\VaultPDF.exe" --action=pdf-to-jpg "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\08_watermark" "MUIVerb" "Add Watermark"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\08_watermark" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\08_watermark\command" "" '"$INSTDIR\VaultPDF.exe" --action=watermark "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\09_page_numbers" "MUIVerb" "Add Page Numbers"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\09_page_numbers" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\09_page_numbers\command" "" '"$INSTDIR\VaultPDF.exe" --action=page-numbers "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\10_protect" "MUIVerb" "Protect PDF"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\10_protect" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\10_protect\command" "" '"$INSTDIR\VaultPDF.exe" --action=protect "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\11_unlock" "MUIVerb" "Remove PDF Password"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\11_unlock" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\11_unlock\command" "" '"$INSTDIR\VaultPDF.exe" --action=unlock "%1"'

  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\12_viewer" "MUIVerb" "Open in PDF Viewer"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\12_viewer" "Icon" "$INSTDIR\VaultPDF.exe,0"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF\shell\12_viewer\command" "" '"$INSTDIR\VaultPDF.exe" --action=viewer "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault"
!macroend
