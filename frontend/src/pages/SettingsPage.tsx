import { useState, useEffect } from 'react'
import { Settings } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { settingsApi } from '@/api/settings'
import { useSettingsStore } from '@/stores/settingsStore'
import { toast } from 'sonner'

const TIMEZONE_OPTIONS = [
  'Asia/Taipei',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
]

export function SettingsPage() {
  const { timezone, setTimezone } = useSettingsStore()
  const [selected, setSelected] = useState(timezone)
  const [saving, setSaving] = useState(false)
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    setSelected(timezone)
  }, [timezone])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const previewTime = now.toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: selected,
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      const data = await settingsApi.update({ timezone: selected })
      setTimezone(data.timezone)
      toast.success('設定已儲存')
    } catch {
      // error handled by client interceptor
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-6 w-6 text-muted-foreground" />
        <h2 className="text-2xl font-bold">設定</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>時區設定</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="timezone">時區</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger id="timezone" className="w-full">
                <SelectValue placeholder="選擇時區" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border p-3 bg-muted/50 text-sm">
            <span className="text-muted-foreground">目前時間預覽：</span>
            <span className="font-mono ml-1">{previewTime}</span>
          </div>

          <Button onClick={handleSave} disabled={saving}>
            {saving ? '儲存中...' : '儲存設定'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
