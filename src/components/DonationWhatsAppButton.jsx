import { MessageCircle } from 'lucide-react'
import { displayNameFull, money, normalizeDonorPhone } from '../format'
import { share } from '../lib/share'

export default function DonationWhatsAppButton({ donation }) {
  if (!donation?.donor_phone) return null

  const openWhatsApp = () => {
    const donorName = displayNameFull(donation)
    const amount =
      Number(donation.amount) > 0 ? money(donation.amount, donation.currency) : 'تبرع عيني'
    const message = `السلام عليكم أخي الكريم ${donorName}، تم قيد تبرعك الكريم في مشروع سبيل الخير - كحلان بمبلغ ${amount}، كتب الله أجرك وتقبل منك.`
    share.whatsapp(normalizeDonorPhone(donation.donor_phone), message)
  }

  return (
    <button
      type="button"
      onClick={openWhatsApp}
      aria-label={`إرسال إشعار واتساب إلى ${displayNameFull(donation)}`}
      title="إرسال إشعار واتساب"
      className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full bg-emerald-600 px-2 text-[10px] font-bold text-white hover:bg-emerald-700 transition-colors"
    >
      <MessageCircle size={15} />
      <span>واتساب</span>
    </button>
  )
}
