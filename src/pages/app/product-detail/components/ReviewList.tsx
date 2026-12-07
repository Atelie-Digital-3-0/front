import { useEffect, useState } from 'react'
import { Sparkles, User } from 'lucide-react'
import { Stars } from '../../../../components/ui/Stars'
import { Button } from '../../../../components/ui/Button'
import { ReviewModal } from './ReviewModal'
import { reviews as reviewService, type Review } from '../../../../services/reviews'
import { useRequireCompleteAccount } from '../../../../hooks/useRequireCompleteAccount'
import { useToast } from '../../../../providers/toastContext'

type ReviewListProps = {
  productId: string
  variationId: string
  variant?: string | null
}

type ReviewSummaryProps = {
  average: number
  distribution: Record<1 | 2 | 3 | 4 | 5, number>
  onAddReview: () => void
}

function ReviewCard({ review }: { review: Review }) {
  const comment = review.comment?.trim() || 'Avaliação sem comentário.'
  return (
    <div className="bg-card rounded-2xl p-6 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
          {review.user_profile_image_url
            ? <img src={review.user_profile_image_url} alt="" className="h-full w-full object-cover" />
            : <User size={24} color="gray" />}
        </div>
        <p className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-text">{review.user_name || 'Cliente verificado'}</p>
      </div>
      <div className="flex items-center gap-2">
        <Stars rating={review.rating} />
        <span className="text-sm font-semibold text-text">{review.variant_name || 'Avaliação do produto'}</span>
      </div>
      <p className="break-words [overflow-wrap:anywhere] text-sm text-text/70 leading-relaxed">{comment}</p>
    </div>
  )
}

function ReviewSummary({ average, distribution, onAddReview }: ReviewSummaryProps) {
  const total = Object.values(distribution).reduce((sum, count) => sum + count, 0)
  return (
    <div className="flex flex-col gap-4 min-w-48">
      <div className="flex items-end gap-2">
        <span className="text-5xl text-primary font-body font-bold">{average.toFixed(1)}</span>
        <div className="pb-1 flex flex-col">
          <Stars rating={average} />
          <p className="text-xs text-text/50 font-body">{total} avaliações</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {([5, 4, 3, 2, 1] as const).map(star => {
          const count = distribution[star]
          const percentage = total > 0 ? (count / total) * 100 : 0
          return (
            <div key={star} className="flex items-center gap-2">
              <span className="text-xs text-text/60 w-3 text-right">{star}</span>
              <div className="flex-1 h-2.5 bg-surface rounded-full overflow-hidden border border-primary/20">
                <div className="h-full bg-warning rounded-full" style={{ width: `${percentage}%` }} />
              </div>
              <span className="text-xs text-text/50 w-12 text-right">{count}</span>
            </div>
          )
        })}
      </div>
      <Button onClick={onAddReview} size="md">Adicionar avaliação</Button>
    </div>
  )
}

export function ReviewList({ productId, variationId, variant }: ReviewListProps) {
  const requireCompleteAccount = useRequireCompleteAccount()
  const notify = useToast()
  const [modalOpen, setModalOpen] = useState(false)
  const [items, setItems] = useState<Review[]>([])
  const [average, setAverage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [aiSummary, setAiSummary] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState(false)

  useEffect(() => {
    let active = true
    reviewService.list(productId)
      .then(result => {
        if (!active) return
        setAiSummary(null)
        setSummaryError(false)
        setSummaryLoading(false)
        setItems(result.reviews)
        setAverage(result.average_rating)
        if (result.reviews.length > 0) {
          setSummaryLoading(true)
          reviewService.summary(productId)
            .then(summary => { if (active) setAiSummary(summary.summary) })
            .catch(() => { if (active) setSummaryError(true) })
            .finally(() => { if (active) setSummaryLoading(false) })
        }
      })
      .catch(() => { if (active) setError('Não foi possível carregar as avaliações.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [productId])

  const distribution = items.reduce(
    (result, review) => {
      const rating = review.rating as 1 | 2 | 3 | 4 | 5
      result[rating] += 1
      return result
    },
    { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<1 | 2 | 3 | 4 | 5, number>,
  )

  async function openReviewModal() {
    if (!(await requireCompleteAccount())) return
    setModalOpen(true)
  }

  async function submitReview(rating: number, comment: string) {
    const created = await reviewService.create(productId, rating, comment, variationId)
    setItems(current => [created, ...current])
    setAverage(current => ((current * items.length) + created.rating) / (items.length + 1))
    setModalOpen(false)
    notify('success', 'Avaliação enviada.')
    setAiSummary(null)
    setSummaryError(false)
    setSummaryLoading(true)
    reviewService.summary(productId)
      .then(summary => setAiSummary(summary.summary))
      .catch(() => setSummaryError(true))
      .finally(() => setSummaryLoading(false))
  }

  if (loading) return <p className="text-sm text-text/50">Carregando avaliações...</p>

  return (
    <section className="mt-12 flex flex-col gap-6">
      <h2 className="text-2xl font-bold">Avaliações dos clientes</h2>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {items.length > 0 && (summaryLoading || aiSummary || summaryError) && (
        <aside aria-label="Resumo das avaliações por IA" className="rounded-2xl border border-primary/15 bg-primary/5 p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Sparkles size={18} aria-hidden="true" />
            <h3 className="font-semibold">Resumo das avaliações por IA</h3>
          </div>
          {summaryLoading && <p className="text-sm text-text/60">Preparando resumo das avaliações...</p>}
          {!summaryLoading && aiSummary && <p className="whitespace-pre-line text-sm leading-relaxed text-text/80">{aiSummary}</p>}
          {!summaryLoading && summaryError && <p className="text-sm text-text/60">O resumo está indisponível no momento. Você ainda pode ler as avaliações abaixo.</p>}
        </aside>
      )}
      <div className="flex flex-col lg:flex-row gap-8">
        <ReviewSummary average={average} distribution={distribution} onAddReview={() => void openReviewModal()} />
        <div className="flex flex-col gap-4 flex-1">
          {items.length === 0
            ? <p className="text-sm text-text/50">Este produto ainda não possui avaliações.</p>
            : items.map(review => <ReviewCard key={review.id} review={review} />)}
        </div>
      </div>
      {modalOpen && (
        <ReviewModal variant={variant} onClose={() => setModalOpen(false)} onSubmit={submitReview} />
      )}
    </section>
  )
}
