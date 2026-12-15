param(
  [Parameter(Mandatory)][string]$Folder,
  [Parameter(Mandatory)][string]$BaseUrl,
  [Parameter(Mandatory)][string]$InstanceId,
  [Parameter(Mandatory)][string]$To,
  [Parameter(Mandatory)][string]$ApiKey
)
$ErrorActionPreference = 'Stop'
$files = @(Get-ChildItem -LiteralPath $Folder -File | Where-Object { $_.Extension -in '.png', '.webp', '.jpg', '.jpeg' } | Sort-Object Name)
if (!$files.Count) { throw 'No sticker images found in folder' }
$results = @()
foreach ($file in $files) {
  $body = @{
    to = $To
    mediaBase64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
  } | ConvertTo-Json -Compress
  $response = Invoke-RestMethod -Method Post -Uri "$($BaseUrl.TrimEnd('/'))/api/v1/instances/$InstanceId/messages/sticker" -Headers @{ 'X-API-Key' = $ApiKey } -ContentType 'application/json' -Body $body
  $entry = [pscustomobject]@{ File = $file.Name; MessageId = $response.data.messageId; Status = $response.data.status }
  $results += $entry
  $entry | Export-Csv -LiteralPath (Join-Path $Folder 'sticker-queue-results.csv') -NoTypeInformation -Append
  Write-Host "Queued sticker $($results.Count)/$($files.Count): $($file.Name)"
  # Keep requests sequential; the worker applies per-instance sending pacing.
}
