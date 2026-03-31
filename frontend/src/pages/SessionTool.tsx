import { useState } from 'react'
import {
  Card, Button, Input, Space, Tag, message, Collapse,
  Switch, Typography, Divider, Alert
} from 'antd'
import {
  ThunderboltOutlined, DownloadOutlined,
  CheckCircleOutlined, CloseCircleOutlined, CopyOutlined,
} from '@ant-design/icons'
import { apiFetch } from '@/lib/utils'

const { TextArea } = Input
const { Text } = Typography

interface ResultItem {
  ok: boolean
  email?: string
  new_session_token?: string
  token_data?: Record<string, string>
  upload_result?: { ok: boolean; msg: string } | null
  error?: string
  st_prefix?: string
}

export default function SessionTool() {
  const [sessionTokens, setSessionTokens] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ResultItem[]>([])
  const [autoUpload, setAutoUpload] = useState(false)
  const [cpaUrl, setCpaUrl] = useState('')
  const [cpaKey, setCpaKey] = useState('')

  const run = async () => {
    const lines = sessionTokens.trim().split('\n').map(l => l.trim()).filter(Boolean)
    if (!lines.length) return message.warning('请输入至少一个 Session Token')
    setLoading(true)
    setResults([])
    try {
      const data = await apiFetch('/chatgpt/session-to-cpa', {
        method: 'POST',
        body: JSON.stringify({
          session_tokens: lines,
          upload_to_cpa: autoUpload,
          cpa_api_url: cpaUrl || undefined,
          cpa_api_key: cpaKey || undefined,
        }),
      })
      setResults(data.results || [])
      const ok = (data.results || []).filter((r: ResultItem) => r.ok).length
      message.success(`完成：${ok}/${lines.length} 成功`)
    } catch (e: any) {
      message.error(`请求失败: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }

  const downloadJson = (item: ResultItem) => {
    if (!item.token_data) return
    const blob = new Blob([JSON.stringify(item.token_data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${item.email || 'token'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadAll = () => {
    results.filter(r => r.ok && r.token_data).forEach(r => downloadJson(r))
  }

  const copyJson = (item: ResultItem) => {
    if (!item.token_data) return
    navigator.clipboard.writeText(JSON.stringify(item.token_data, null, 2))
    message.success('已复制 JSON')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 'bold', margin: 0 }}>Session Token 工具</h1>
        <p style={{ color: '#7a8ba3', marginTop: 4 }}>通过 Session Token 获取最新 AT 并生成 CPA JSON</p>
      </div>

      <Card title="输入">
        <Space direction="vertical" style={{ width: '100%' }}>
          <TextArea
            value={sessionTokens}
            onChange={e => setSessionTokens(e.target.value)}
            placeholder="每行一个 Session Token（__Secure-next-auth.session-token 的值）"
            rows={5}
            style={{ fontFamily: 'monospace', fontSize: 12 }}
          />

          <Divider style={{ margin: '8px 0' }} />

          <Space align="center">
            <Switch checked={autoUpload} onChange={setAutoUpload} />
            <Text>自动上传到 CPA</Text>
          </Space>

          {autoUpload && (
            <Space style={{ width: '100%' }} direction="vertical">
              <Input
                value={cpaUrl}
                onChange={e => setCpaUrl(e.target.value)}
                placeholder="CPA API URL（如 https://your-cpa.example.com）"
              />
              <Input.Password
                value={cpaKey}
                onChange={e => setCpaKey(e.target.value)}
                placeholder="CPA API Key（可选）"
              />
            </Space>
          )}

          <Space>
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              loading={loading}
              onClick={run}
            >
              开始获取
            </Button>
            {results.filter(r => r.ok).length > 0 && (
              <Button icon={<DownloadOutlined />} onClick={downloadAll}>
                下载全部 JSON（{results.filter(r => r.ok).length} 个）
              </Button>
            )}
          </Space>
        </Space>
      </Card>

      {results.length > 0 && (
        <Card title={`结果（${results.filter(r => r.ok).length}/${results.length} 成功）`}>
          <Space direction="vertical" style={{ width: '100%' }}>
            {results.map((item, idx) => (
              <div
                key={idx}
                style={{
                  border: `1px solid ${item.ok ? '#52c41a40' : '#ff4d4f40'}`,
                  borderRadius: 8,
                  padding: '10px 14px',
                  background: item.ok ? 'rgba(82,196,26,0.04)' : 'rgba(255,77,79,0.04)',
                }}
              >
                <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                  <Space>
                    {item.ok
                      ? <CheckCircleOutlined style={{ color: '#52c41a' }} />
                      : <CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
                    <Text strong style={{ fontFamily: 'monospace' }}>
                      {item.ok ? item.email : item.st_prefix}
                    </Text>
                    {item.ok && item.token_data?.expired && (
                      <Tag color="blue">AT 到期: {item.token_data.expired}</Tag>
                    )}
                    {item.upload_result && (
                      <Tag color={item.upload_result.ok ? 'success' : 'error'}>
                        CPA: {item.upload_result.msg}
                      </Tag>
                    )}
                  </Space>
                  {item.ok && (
                    <Space>
                      <Button size="small" icon={<CopyOutlined />} onClick={() => copyJson(item)}>
                        复制 JSON
                      </Button>
                      <Button size="small" icon={<DownloadOutlined />} onClick={() => downloadJson(item)}>
                        下载
                      </Button>
                    </Space>
                  )}
                </Space>

                {!item.ok && (
                  <Alert
                    type="error"
                    message={item.error}
                    style={{ marginTop: 8 }}
                    showIcon
                  />
                )}

                {item.ok && item.token_data && (
                  <Collapse
                    ghost
                    style={{ marginTop: 4 }}
                    items={[{
                      key: '1',
                      label: <Text type="secondary" style={{ fontSize: 12 }}>查看 JSON</Text>,
                      children: (
                        <pre style={{
                          fontFamily: 'monospace',
                          fontSize: 11,
                          background: 'rgba(0,0,0,0.05)',
                          padding: 8,
                          borderRadius: 4,
                          overflowX: 'auto',
                          margin: 0,
                          maxHeight: 200,
                          overflowY: 'auto',
                        }}>
                          {JSON.stringify(item.token_data, null, 2)}
                        </pre>
                      ),
                    }]}
                  />
                )}
              </div>
            ))}
          </Space>
        </Card>
      )}
    </div>
  )
}
