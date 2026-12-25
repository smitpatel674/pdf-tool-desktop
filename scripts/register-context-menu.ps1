param(
  [Parameter(Mandatory = $true)]
  [string]$ExePath
)

$resolvedExe = (Resolve-Path $ExePath).Path
$rootKey = "HKCU:\Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault"

New-Item -Path $rootKey -Force | Out-Null
Set-ItemProperty -Path $rootKey -Name "MUIVerb" -Value "FolioVault PDF Tools"
Set-ItemProperty -Path $rootKey -Name "SubCommands" -Value ""
Set-ItemProperty -Path $rootKey -Name "Icon" -Value "`"$resolvedExe`",0"

$actions = @(
  @{ Key = "01_edit"; Label = "Edit PDF"; Action = "edit" },
  @{ Key = "02_merge"; Label = "Merge PDF"; Action = "merge" },
  @{ Key = "03_split"; Label = "Split PDF"; Action = "split" },
  @{ Key = "04_compress"; Label = "Compress PDF"; Action = "compress" },
  @{ Key = "05_organize"; Label = "Organize PDF"; Action = "organize" },
  @{ Key = "06_rotate"; Label = "Rotate PDF"; Action = "rotate" },
  @{ Key = "07_pdf_to_images"; Label = "PDF to JPG / PNG"; Action = "pdf-to-images" },
  @{ Key = "08_watermark"; Label = "Add Watermark"; Action = "watermark" },
  @{ Key = "09_page_numbers"; Label = "Add Page Numbers"; Action = "page-numbers" },
  @{ Key = "10_protect"; Label = "Protect PDF"; Action = "protect" },
  @{ Key = "11_unlock"; Label = "Remove PDF Password"; Action = "unlock" },
  @{ Key = "12_viewer"; Label = "Open in PDF Viewer"; Action = "viewer" }
)

foreach ($item in $actions) {
  $itemKey = "$rootKey\shell\$($item.Key)"
  $cmdKey = "$itemKey\command"
  New-Item -Path $cmdKey -Force | Out-Null
  Set-ItemProperty -Path $itemKey -Name "MUIVerb" -Value $item.Label
  Set-ItemProperty -Path $itemKey -Name "Icon" -Value "`"$resolvedExe`",0"
  Set-ItemProperty -Path $cmdKey -Name "(Default)" -Value "`"$resolvedExe`" --action=$($item.Action) `"%1`""
}

Write-Host "Registered FolioVault Windows Explorer context menu for .pdf files."
