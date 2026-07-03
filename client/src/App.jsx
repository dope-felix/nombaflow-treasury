import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import './App.css'

const sampleCsv = `accountNumber,bankCode,bankName,accountName,amount,narration
0123456789,058,GTBank,Ada Okafor,125000,Vendor payout
0987654321,044,Access Bank,Tunde Bello,78000,Field allowance`

const money = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})

const statusTone = {
  completed: 'good',
  success: 'good',
  processing: 'warn',
  pending: 'warn',
  partial: 'mixed',
  failed: 'bad',
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return []

  const headers = lines[0].split(',').map((header) => header.trim())

  return lines.slice(1).map((line) => {
    const values = line.split(',').map((value) => value.trim())
    const row = headers.reduce((acc, header, index) => {
      acc[header] = values[index] || ''
      return acc
    }, {})

    return {
      accountNumber: row.accountNumber,
      bankCode: row.bankCode,
      bankName: row.bankName,
      accountName: row.accountName,
      amount: Number(row.amount || 0),
      narration: row.narration,
    }
  })
}

function pickData(response, fallback) {
  return response?.data?.data ?? fallback
}

function StatusPill({ value }) {
  const tone = statusTone[value] || 'neutral'
  return <span className={`pill ${tone}`}>{value || 'unknown'}</span>
}

function App() {
  const [activeView, setActiveView] = useState('payouts')
  const [csvText, setCsvText] = useState(sampleCsv)
  const [batchDescription, setBatchDescription] = useState('July supplier payouts')
  const [batches, setBatches] = useState([])
  const [selectedBatch, setSelectedBatch] = useState(null)
  const [beneficiaries, setBeneficiaries] = useState([])
  const [transactions, setTransactions] = useState([])
  const [webhooks, setWebhooks] = useState([])
  const [driftReport, setDriftReport] = useState({ total: 0, transactions: [] })
  const [health, setHealth] = useState(null)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [beneficiaryForm, setBeneficiaryForm] = useState({
    accountNumber: '',
    bankCode: '',
    bankName: '',
  })

  const recipients = useMemo(() => parseCsv(csvText), [csvText])
  const validRecipients = recipients.filter(
    (row) => row.accountNumber && row.bankCode && row.amount > 0,
  )
  const invalidRows = recipients.length - validRecipients.length
  const totalUploadAmount = validRecipients.reduce((sum, row) => sum + row.amount, 0)

  const stats = useMemo(() => {
    const totalQueued = batches.reduce((sum, batch) => sum + (batch.totalRecipients || 0), 0)
    const totalProcessed = batches.reduce(
      (sum, batch) => sum + (batch.successCount || 0) + (batch.failureCount || 0),
      0,
    )
    const totalValue = batches.reduce((sum, batch) => sum + (batch.totalAmount || 0), 0)
    const failures = batches.reduce((sum, batch) => sum + (batch.failureCount || 0), 0)

    return {
      totalQueued,
      totalProcessed,
      totalValue: totalValue / 100,
      failures,
    }
  }, [batches])

  const loadDashboard = useCallback(async () => {
    try {
      const [healthRes, batchesRes, beneficiariesRes, transactionsRes, webhooksRes, driftRes] =
        await Promise.allSettled([
          axios.get('/api/health', { validateStatus: () => true }),
          axios.get('/api/payouts'),
          axios.get('/api/beneficiaries'),
          axios.get('/api/transactions?limit=20'),
          axios.get('/api/webhooks?limit=20'),
          axios.get('/api/transactions/report/drift'),
        ])

      if (healthRes.status === 'fulfilled') setHealth(pickData(healthRes.value, healthRes.value.data))
      if (batchesRes.status === 'fulfilled') setBatches(pickData(batchesRes.value, []))
      if (beneficiariesRes.status === 'fulfilled') setBeneficiaries(pickData(beneficiariesRes.value, []))
      if (transactionsRes.status === 'fulfilled') {
        setTransactions(pickData(transactionsRes.value, { transactions: [] }).transactions || [])
      }
      if (webhooksRes.status === 'fulfilled') setWebhooks(pickData(webhooksRes.value, []))
      if (driftRes.status === 'fulfilled') {
        setDriftReport(pickData(driftRes.value, { total: 0, transactions: [] }))
      }
    } catch (error) {
      setNotice(error.message)
    }
  }, [])

  useEffect(() => {
    const timeout = window.setTimeout(loadDashboard, 0)
    const interval = window.setInterval(loadDashboard, 10000)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [loadDashboard])

  async function submitPayoutBatch() {
    setLoading(true)
    setNotice('')
    try {
      const response = await axios.post('/api/payouts', {
        description: batchDescription,
        recipients: validRecipients,
      })
      setNotice(response.data.message || 'Payout batch queued')
      await loadDashboard()
    } catch (error) {
      setNotice(error.response?.data?.error || error.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadBatch(batchRef) {
    setLoading(true)
    try {
      const response = await axios.get(`/api/payouts/${batchRef}`)
      setSelectedBatch(pickData(response, null))
    } catch (error) {
      setNotice(error.response?.data?.error || error.message)
    } finally {
      setLoading(false)
    }
  }

  async function saveBeneficiary(event) {
    event.preventDefault()
    setLoading(true)
    setNotice('')
    try {
      await axios.post('/api/beneficiaries', beneficiaryForm)
      setBeneficiaryForm({ accountNumber: '', bankCode: '', bankName: '' })
      setNotice('Beneficiary verified and saved')
      await loadDashboard()
    } catch (error) {
      setNotice(error.response?.data?.error || error.message)
    } finally {
      setLoading(false)
    }
  }

  async function runReconciliation() {
    setLoading(true)
    setNotice('')
    try {
      const response = await axios.post('/api/transactions/reconcile')
      const result = pickData(response, {})
      setNotice(`Reconciliation checked ${result.totalChecked || 0} records with ${result.totalIssues || 0} issues`)
      await loadDashboard()
    } catch (error) {
      setNotice(error.response?.data?.error || error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">NombaFlow</p>
          <h1>Treasury</h1>
        </div>

        <nav className="nav-list" aria-label="Dashboard views">
          {[
            ['payouts', 'Bulk payouts'],
            ['beneficiaries', 'Beneficiaries'],
            ['transactions', 'Transactions'],
            ['webhooks', 'Webhooks'],
            ['reconciliation', 'Reconciliation'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={activeView === key ? 'active' : ''}
              onClick={() => setActiveView(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="service-card">
          <span className="label">Server</span>
          <strong>{health?.status || 'checking'}</strong>
          <small>Nomba: {health?.services?.nomba || 'unknown'}</small>
          <small>MongoDB: {health?.services?.mongodb || 'unknown'}</small>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Operations console</p>
            <h2>{activeViewTitle(activeView)}</h2>
          </div>
          <button className="secondary" type="button" onClick={loadDashboard} disabled={loading}>
            Refresh
          </button>
        </header>

        {notice && <div className="notice">{notice}</div>}

        <section className="metrics-grid">
          <Metric label="Queued recipients" value={stats.totalQueued} />
          <Metric label="Processed" value={stats.totalProcessed} />
          <Metric label="Payout value" value={money.format(stats.totalValue)} />
          <Metric label="Exceptions" value={stats.failures + (driftReport.total || 0)} tone="alert" />
        </section>

        {activeView === 'payouts' && (
          <section className="two-column">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Upload payout CSV</h3>
                  <p>{validRecipients.length} valid recipients, {invalidRows} invalid rows</p>
                </div>
                <strong>{money.format(totalUploadAmount)}</strong>
              </div>

              <label className="field">
                Batch description
                <input
                  value={batchDescription}
                  onChange={(event) => setBatchDescription(event.target.value)}
                />
              </label>

              <label className="field">
                CSV payload
                <textarea
                  value={csvText}
                  onChange={(event) => setCsvText(event.target.value)}
                  rows={8}
                  spellCheck="false"
                />
              </label>

              <button
                className="primary"
                type="button"
                onClick={submitPayoutBatch}
                disabled={loading || validRecipients.length === 0}
              >
                Queue payout batch
              </button>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Batch status</h3>
                  <p>Latest payout batches from the server</p>
                </div>
              </div>

              <div className="list">
                {batches.map((batch) => (
                  <button
                    className="list-row clickable"
                    key={batch.batchRef}
                    type="button"
                    onClick={() => loadBatch(batch.batchRef)}
                  >
                    <div>
                      <strong>{batch.description}</strong>
                      <small>{batch.batchRef}</small>
                    </div>
                    <span>{batch.successCount || 0}/{batch.totalRecipients}</span>
                    <StatusPill value={batch.status} />
                  </button>
                ))}
                {batches.length === 0 && <Empty text="No payout batches yet" />}
              </div>
            </div>

            {selectedBatch && (
              <div className="panel wide">
                <div className="panel-header">
                  <div>
                    <h3>{selectedBatch.batch.description}</h3>
                    <p>{selectedBatch.batch.batchRef}</p>
                  </div>
                  <StatusPill value={selectedBatch.batch.status} />
                </div>
                <DataTable
                  columns={['Beneficiary', 'Bank', 'Amount', 'Status']}
                  rows={selectedBatch.transfers.map((transfer) => [
                    transfer.accountName,
                    `${transfer.bankCode} / ${transfer.accountNumber}`,
                    money.format(transfer.amount),
                    <StatusPill key={transfer.merchantTxRef} value={transfer.status} />,
                  ])}
                />
              </div>
            )}
          </section>
        )}

        {activeView === 'beneficiaries' && (
          <section className="two-column">
            <form className="panel" onSubmit={saveBeneficiary}>
              <div className="panel-header">
                <div>
                  <h3>Add beneficiary</h3>
                  <p>Verifies with Nomba lookup before saving</p>
                </div>
              </div>
              <label className="field">
                Account number
                <input
                  value={beneficiaryForm.accountNumber}
                  onChange={(event) =>
                    setBeneficiaryForm((form) => ({ ...form, accountNumber: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                Bank code
                <input
                  value={beneficiaryForm.bankCode}
                  onChange={(event) =>
                    setBeneficiaryForm((form) => ({ ...form, bankCode: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                Bank name
                <input
                  value={beneficiaryForm.bankName}
                  onChange={(event) =>
                    setBeneficiaryForm((form) => ({ ...form, bankName: event.target.value }))
                  }
                />
              </label>
              <button className="primary" type="submit" disabled={loading}>
                Verify and save
              </button>
            </form>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Saved beneficiaries</h3>
                  <p>{beneficiaries.length} verified records</p>
                </div>
              </div>
              <DataTable
                columns={['Name', 'Bank', 'Account']}
                rows={beneficiaries.map((beneficiary) => [
                  beneficiary.accountName,
                  beneficiary.bankName || beneficiary.bankCode,
                  beneficiary.accountNumber,
                ])}
                empty="No beneficiaries saved yet"
              />
            </div>
          </section>
        )}

        {activeView === 'transactions' && (
          <div className="panel">
            <div className="panel-header">
              <div>
                <h3>Transaction history</h3>
                <p>Local reconciled records and transfer matches</p>
              </div>
            </div>
            <DataTable
              columns={['Reference', 'Type', 'Amount', 'Status']}
              rows={transactions.map((transaction) => [
                transaction.merchantTxRef,
                transaction.type,
                money.format((transaction.amount || 0) / 100),
                <StatusPill key={transaction.merchantTxRef} value={transaction.status} />,
              ])}
              empty="No reconciled transactions yet"
            />
          </div>
        )}

        {activeView === 'webhooks' && (
          <div className="panel">
            <div className="panel-header">
              <div>
                <h3>Webhook live feed</h3>
                <p>Latest signed Nomba events captured by the server</p>
              </div>
            </div>
            <div className="event-feed">
              {webhooks.map((event) => (
                <article className="event-row" key={event._id || event.requestId}>
                  <div>
                    <strong>{event.eventType}</strong>
                    <small>{event.requestId}</small>
                  </div>
                  <time>{event.createdAt ? new Date(event.createdAt).toLocaleString() : 'pending'}</time>
                </article>
              ))}
              {webhooks.length === 0 && <Empty text="No webhook events received yet" />}
            </div>
          </div>
        )}

        {activeView === 'reconciliation' && (
          <section className="two-column">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Reconciliation control</h3>
                  <p>Compare local transfers against Nomba transactions</p>
                </div>
              </div>
              <button className="primary" type="button" onClick={runReconciliation} disabled={loading}>
                Run reconciliation
              </button>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Drift report</h3>
                  <p>{driftReport.total || 0} open exceptions</p>
                </div>
              </div>
              <DataTable
                columns={['Reference', 'Reason', 'Amount']}
                rows={(driftReport.transactions || []).map((transaction) => [
                  transaction.merchantTxRef,
                  transaction.driftReason || 'review',
                  money.format((transaction.amount || 0) / 100),
                ])}
                empty="No drift detected"
              />
            </div>
          </section>
        )}
      </section>
    </main>
  )
}

function activeViewTitle(view) {
  return {
    payouts: 'Bulk payout upload and tracking',
    beneficiaries: 'Beneficiary management',
    transactions: 'Transaction history',
    webhooks: 'Webhook event log',
    reconciliation: 'Reconciliation report',
  }[view]
}

function Metric({ label, value, tone = '' }) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function DataTable({ columns, rows, empty = 'No records found' }) {
  if (!rows.length) return <Empty text={empty} />

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Empty({ text }) {
  return <div className="empty">{text}</div>
}

export default App
