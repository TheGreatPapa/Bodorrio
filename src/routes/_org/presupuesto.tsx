import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import type { BudgetSummary, Expense, Payment } from '../../lib/database.types'
import { formatDate, formatMoney, parseMoneyToCents } from '../../lib/format'
import { budgetSummaryQuery } from '../../lib/queries'
import { MutationError, QueryState, confirmDelete } from '../../components/ui'

type ExpenseWithPayments = Expense & { payments: Payment[] }

const expensesQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['budget', weddingId, 'expenses'],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('expenses')
          .select('*, payments(*)')
          .eq('wedding_id', weddingId)
          .order('due_date', { nullsFirst: false }),
      ) as ExpenseWithPayments[],
  })

export const Route = createFileRoute('/_org/presupuesto')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(budgetSummaryQuery(context.wedding.id)),
      context.queryClient.ensureQueryData(expensesQuery(context.wedding.id)),
    ]),
  component: BudgetPage,
})

function useMoney() {
  const { wedding } = Route.useRouteContext()
  return (cents: number) => formatMoney(cents, wedding.currency)
}

function BudgetPage() {
  const { wedding } = Route.useRouteContext()
  const summary = useQuery(budgetSummaryQuery(wedding.id))
  const expenses = useQuery(expensesQuery(wedding.id))
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['budget', wedding.id] })
  const money = useMoney()

  const totals = (summary.data ?? []).reduce(
    (t, c) => ({
      planned: t.planned + c.planned_cents,
      committed: t.committed + c.committed_cents,
      paid: t.paid + c.paid_cents,
    }),
    { planned: 0, committed: 0, paid: 0 },
  )

  return (
    <section className="stack">
      <h1>Presupuesto</h1>
      <div className="stats">
        <Stat label="Previsto" value={money(totals.planned)} />
        <Stat label="Comprometido" value={money(totals.committed)} />
        <Stat label="Pagado" value={money(totals.paid)} />
        <Stat label="Pendiente de pago" value={money(totals.committed - totals.paid)} />
      </div>

      <h2>Categorías</h2>
      <CategoryForm weddingId={wedding.id} onDone={refresh} />
      <QueryState isPending={summary.isPending} error={summary.error}>
        <table>
          <thead>
            <tr>
              <th>Categoría</th>
              <th className="num">Previsto</th>
              <th className="num">Comprometido</th>
              <th className="num">Pagado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {summary.data?.map((c) => (
              <CategoryRow key={c.category_id} category={c} onChange={refresh} />
            ))}
          </tbody>
        </table>
      </QueryState>

      <h2>Gastos</h2>
      {summary.data && summary.data.length > 0 ? (
        <ExpenseForm weddingId={wedding.id} categories={summary.data} onDone={refresh} />
      ) : (
        <p className="muted">Crea una categoría para poder añadir gastos.</p>
      )}
      <QueryState isPending={expenses.isPending} error={expenses.error}>
        {expenses.data?.map((e) => (
          <ExpenseCard
            key={e.id}
            expense={e}
            categoryName={summary.data?.find((c) => c.category_id === e.category_id)?.name ?? ''}
            onChange={refresh}
          />
        ))}
      </QueryState>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function CategoryForm({ weddingId, onDone }: { weddingId: string; onDone: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [planned, setPlanned] = useState('')
  const add = useMutation({
    mutationFn: async () => {
      const cents = planned ? parseMoneyToCents(planned) : 0
      if (cents === null) throw new Error('Importe no válido')
      unwrap(await supabase.from('budget_categories').insert({ wedding_id: weddingId, name: name.trim(), planned_cents: cents }))
    },
    onSuccess: async () => {
      setName('')
      setPlanned('')
      await onDone()
    },
  })
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate()
      }}
    >
      <input required placeholder="Categoría (p. ej. Catering)" value={name} onChange={(e) => setName(e.target.value)} />
      <input inputMode="decimal" placeholder="Previsto (€)" value={planned} onChange={(e) => setPlanned(e.target.value)} />
      <button type="submit" disabled={add.isPending}>Añadir</button>
      <MutationError error={add.error} />
    </form>
  )
}

function CategoryRow({ category, onChange }: { category: BudgetSummary; onChange: () => Promise<void> }) {
  const money = useMoney()
  const remove = useMutation({
    mutationFn: async () =>
      unwrap(await supabase.from('budget_categories').delete().eq('id', category.category_id)),
    onSuccess: onChange,
  })
  const over = category.committed_cents > category.planned_cents
  return (
    <tr>
      <td>{category.name}</td>
      <td className="num">{money(category.planned_cents)}</td>
      <td className={`num ${over ? 'error' : ''}`}>{money(category.committed_cents)}</td>
      <td className="num">{money(category.paid_cents)}</td>
      <td>
        <button
          className="danger small"
          onClick={() => confirmDelete(`la categoría «${category.name}»`) && remove.mutate()}
          title="Solo se puede borrar si no tiene gastos"
        >
          Borrar
        </button>
        {remove.error && <span className="error small"> Tiene gastos: bórralos antes.</span>}
      </td>
    </tr>
  )
}

function ExpenseForm({
  weddingId,
  categories,
  onDone,
}: {
  weddingId: string
  categories: BudgetSummary[]
  onDone: () => Promise<void>
}) {
  const empty = { category_id: categories[0].category_id, description: '', vendor: '', amount: '', due_date: '' }
  const [form, setForm] = useState(empty)
  const add = useMutation({
    mutationFn: async () => {
      const cents = parseMoneyToCents(form.amount)
      if (cents === null) throw new Error('Importe no válido')
      unwrap(
        await supabase.from('expenses').insert({
          wedding_id: weddingId,
          category_id: form.category_id,
          description: form.description.trim(),
          vendor: form.vendor.trim() || null,
          amount_cents: cents,
          due_date: form.due_date || null,
        }),
      )
    },
    onSuccess: async () => {
      setForm({ ...empty, category_id: form.category_id })
      await onDone()
    },
  })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value })
  return (
    <form
      className="grid"
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate()
      }}
    >
      <select value={form.category_id} onChange={set('category_id')} aria-label="Categoría">
        {categories.map((c) => (
          <option key={c.category_id} value={c.category_id}>
            {c.name}
          </option>
        ))}
      </select>
      <input required placeholder="Concepto" value={form.description} onChange={set('description')} />
      <input placeholder="Proveedor" value={form.vendor} onChange={set('vendor')} />
      <input required inputMode="decimal" placeholder="Importe total (€)" value={form.amount} onChange={set('amount')} />
      <label className="inline">
        Vence <input type="date" value={form.due_date} onChange={set('due_date')} />
      </label>
      <button type="submit" disabled={add.isPending}>Añadir gasto</button>
      <MutationError error={add.error} />
    </form>
  )
}

function ExpenseCard({
  expense,
  categoryName,
  onChange,
}: {
  expense: ExpenseWithPayments
  categoryName: string
  onChange: () => Promise<void>
}) {
  const money = useMoney()
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const paid = expense.payments.reduce((s, p) => s + p.amount_cents, 0)
  const pending = expense.amount_cents - paid

  const pay = useMutation({
    mutationFn: async () => {
      const cents = parseMoneyToCents(amount)
      if (!cents) throw new Error('Importe no válido')
      unwrap(
        await supabase
          .from('payments')
          .insert({ wedding_id: expense.wedding_id, expense_id: expense.id, amount_cents: cents, paid_on: paidOn }),
      )
    },
    onSuccess: async () => {
      setAmount('')
      await onChange()
    },
  })
  const removePayment = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('payments').delete().eq('id', id)),
    onSuccess: onChange,
  })
  const remove = useMutation({
    mutationFn: async () => unwrap(await supabase.from('expenses').delete().eq('id', expense.id)),
    onSuccess: onChange,
  })

  return (
    <article className="card">
      <header className="row spread">
        <div>
          <strong>{expense.description}</strong>{' '}
          <span className="tag">{categoryName}</span>
          <div className="muted small">
            {expense.vendor ?? 'Sin proveedor'} · vence {formatDate(expense.due_date)}
          </div>
        </div>
        <div className="num">
          <strong>{money(expense.amount_cents)}</strong>
          <div className={`small ${pending > 0 ? 'muted' : ''}`}>
            {pending > 0 ? `Pendiente ${money(pending)}` : pending < 0 ? `Pagado de más ${money(-pending)}` : 'Pagado'}
          </div>
        </div>
      </header>
      {expense.payments.length > 0 && (
        <ul className="list small">
          {expense.payments.map((p) => (
            <li key={p.id} className="row spread">
              <span>
                {formatDate(p.paid_on)} · {money(p.amount_cents)}
              </span>
              <button className="link" onClick={() => confirmDelete('este pago') && removePayment.mutate(p.id)}>
                quitar
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          pay.mutate()
        }}
      >
        <input inputMode="decimal" placeholder="Registrar pago (€)" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input type="date" required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        <button type="submit" className="secondary" disabled={pay.isPending}>
          Pagar
        </button>
        <button type="button" className="danger" onClick={() => confirmDelete(`«${expense.description}» y sus pagos`) && remove.mutate()}>
          Borrar gasto
        </button>
      </form>
      <MutationError error={pay.error ?? removePayment.error ?? remove.error} />
    </article>
  )
}
