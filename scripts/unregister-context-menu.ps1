$rootKey = "HKCU:\Software\Classes\SystemFileAssociations\.pdf\shell\FolioVault"
if (Test-Path $rootKey) {
  Remove-Item -Path $rootKey -Recurse -Force
  Write-Host "Removed FolioVault Windows Explorer context menu."
} else {
  Write-Host "No FolioVault context menu entries found."
}
