$rootKey = "HKCU:\Software\Classes\SystemFileAssociations\.pdf\shell\VaultPDF"
if (Test-Path $rootKey) {
  Remove-Item -Path $rootKey -Recurse -Force
  Write-Host "Removed VaultPDF Windows Explorer context menu."
} else {
  Write-Host "No VaultPDF context menu entries found."
}
