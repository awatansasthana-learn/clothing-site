import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  fetchReviewsSupportApi,
  moderateReviewApi,
  replyInquiryApi,
  updateOrderRequestApi,
} from '../../lib/adminApi';
import type {
  AdminInquiryRow,
  AdminOrderRequestRow,
  AdminReviewRow,
} from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';

export function AdminReviewsSupportTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<'reviews' | 'inquiries' | 'requests'>(
    'reviews',
  );
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryRow[]>([]);
  const [requests, setRequests] = useState<AdminOrderRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Per-row reply drafts
  const [reviewReplies, setReviewReplies] = useState<Record<number, string>>({});
  const [inquiryReplies, setInquiryReplies] = useState<Record<number, string>>(
    {},
  );
  const [requestNotes, setRequestNotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchReviewsSupportApi();
      setReviews(res.reviews);
      setInquiries(res.inquiries);
      setRequests(res.orderRequests);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load reviews & support queue.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleReviewVisibility = async (r: AdminReviewRow) => {
    const next = r.moderationStatus === 'approved' ? 'hidden' : 'approved';
    try {
      await moderateReviewApi(r.id, { moderationStatus: next });
      onNotify(`Review marked ${next}.`);
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Could not update review.');
    }
  };

  const submitReviewReply = async (r: AdminReviewRow) => {
    const text = (reviewReplies[r.id] ?? r.adminReply ?? '').trim();
    try {
      await moderateReviewApi(r.id, { adminReply: text });
      onNotify('Saved atelier reply to customer review.');
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Could not save review reply.');
    }
  };

  const submitInquiryReply = async (
    inq: AdminInquiryRow,
    status: 'open' | 'replied' | 'resolved',
  ) => {
    const replyText = (inquiryReplies[inq.id] ?? inq.adminReply ?? '').trim();
    try {
      await replyInquiryApi(inq.id, { status, adminReply: replyText });
      onNotify(`Inquiry from ${inq.name} marked ${status}.`);
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Could not update inquiry.');
    }
  };

  const updateRequestStatus = async (
    reqItem: AdminOrderRequestRow,
    status: 'Submitted' | 'Under Review' | 'Approved' | 'Refunded' | 'Rejected',
  ) => {
    try {
      await updateOrderRequestApi(reqItem.id, {
        status,
        adminNote: (requestNotes[reqItem.id] ?? reqItem.adminNote ?? '').trim(),
      });
      onNotify(`Request for ${reqItem.orderNumber} updated to ${status}.`);
      await load();
    } catch (err: any) {
      onNotify(err?.message || 'Could not update order request.');
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('reviews')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
              subTab === 'reviews'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Product Reviews ({reviews.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('inquiries')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
              subTab === 'inquiries'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Contact Inquiries ({inquiries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border font-medium ${
              subTab === 'requests'
                ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Returns &amp; Cancellations ({requests.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="p-10 text-center text-[#30251F]/55">
          Loading customer feedback &amp; support queue...
        </div>
      ) : subTab === 'reviews' ? (
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-10 text-center text-[#30251F]/55">
              No product reviews submitted yet.
            </div>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#30251F]">
                        {r.productName}
                      </span>
                      <span className="font-mono text-[#B69A68]">
                        {'★'.repeat(r.rating)}
                        {'☆'.repeat(Math.max(0, 5 - r.rating))}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase tracking-wider border ${
                          r.moderationStatus === 'approved'
                            ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]'
                        }`}
                      >
                        {r.moderationStatus}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-[#30251F]">{r.title}</p>
                    <p className="mt-1 text-[#30251F]/75">{r.comment}</p>
                    <p className="mt-1 text-[11px] text-[#30251F]/55">
                      By {r.authorName}
                      {r.authorEmail ? ` (${r.authorEmail})` : ''} ·{' '}
                      {new Date(r.createdAt).toLocaleDateString('en-IN')}
                      {r.verifiedPurchase ? ' · Verified Purchase' : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleReviewVisibility(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                  >
                    {r.moderationStatus === 'approved' ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Review</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Approve &amp; Show</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8D9C5]/60">
                  <input
                    value={reviewReplies[r.id] ?? r.adminReply ?? ''}
                    onChange={(e) =>
                      setReviewReplies({
                        ...reviewReplies,
                        [r.id]: e.target.value,
                      })
                    }
                    placeholder="Write an official Zari & Loom Atelier response..."
                    className="flex-1 min-w-[220px] px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                  <button
                    type="button"
                    onClick={() => submitReviewReply(r)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#30251F] text-[#FFFCF8]"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Save Reply</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : subTab === 'inquiries' ? (
        <div className="space-y-3">
          {inquiries.length === 0 ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-10 text-center text-[#30251F]/55">
              No contact form messages yet.
            </div>
          ) : (
            inquiries.map((inq) => (
              <div
                key={inq.id}
                className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#30251F]">
                        {inq.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase tracking-wider border ${
                          inq.status === 'resolved'
                            ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                            : inq.status === 'replied'
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]'
                              : 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                        }`}
                      >
                        {inq.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[#30251F]/80">{inq.message}</p>
                    <p className="mt-1 text-[11px] text-[#30251F]/55">
                      From {inq.name} ({inq.email}
                      {inq.phone ? ` · ${inq.phone}` : ''}) ·{' '}
                      {new Date(inq.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8D9C5]/60">
                  <input
                    value={inquiryReplies[inq.id] ?? inq.adminReply ?? ''}
                    onChange={(e) =>
                      setInquiryReplies({
                        ...inquiryReplies,
                        [inq.id]: e.target.value,
                      })
                    }
                    placeholder="Record concierge response / resolution notes..."
                    className="flex-1 min-w-[220px] px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                  <button
                    type="button"
                    onClick={() => submitInquiryReply(inq, 'replied')}
                    className="px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                  >
                    Mark Replied
                  </button>
                  <button
                    type="button"
                    onClick={() => submitInquiryReply(inq, 'resolved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#30251F] text-[#FFFCF8]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Resolve</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-10 text-center text-[#30251F]/55">
              No customer return or cancellation requests pending.
            </div>
          ) : (
            requests.map((reqItem) => (
              <div
                key={reqItem.id}
                className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#30251F]">
                        {reqItem.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider border border-[#E8D9C5] bg-[#FAF7F2]">
                        {reqItem.requestType.replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider border border-[#B69A68]/50 bg-[#F3E5DF] text-[#30251F]">
                        {reqItem.status}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-[#30251F]">
                      Reason: {reqItem.reason}
                    </p>
                    {reqItem.details && (
                      <p className="text-[#30251F]/75">{reqItem.details}</p>
                    )}
                    <p className="mt-1 text-[11px] text-[#30251F]/55">
                      {reqItem.customerName} ({reqItem.customerEmail}) · Order
                      Total {formatPaiseAsInr(reqItem.totalPaise)} ·{' '}
                      {new Date(reqItem.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8D9C5]/60">
                  <input
                    value={requestNotes[reqItem.id] ?? reqItem.adminNote ?? ''}
                    onChange={(e) =>
                      setRequestNotes({
                        ...requestNotes,
                        [reqItem.id]: e.target.value,
                      })
                    }
                    placeholder="Admin resolution note..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2]"
                  />
                  {(
                    ['Under Review', 'Approved', 'Refunded', 'Rejected'] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateRequestStatus(reqItem, st)}
                      className={`px-2.5 py-1.5 border text-[11px] ${
                        reqItem.status === st
                          ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                          : 'bg-[#FAF7F2] border-[#E8D9C5] hover:border-[#B69A68]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
