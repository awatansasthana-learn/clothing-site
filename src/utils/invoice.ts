import type { OrderRecord } from '../types/shop';
import { formatPaise } from './commerce';

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPaymentStatusLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid (Verified via Razorpay)';
    case 'authorized':
      return 'Authorized (Razorpay)';
    case 'cod_pending':
      return 'Payable on Delivery (COD)';
    case 'refunded':
      return 'Refunded';
    case 'failed':
      return 'Payment Failed';
    default:
      return 'Payment Pending';
  }
}

/**
 * Generates an XSS-safe, print-ready Indian GST tax invoice HTML document
 * and triggers a browser file download (no window.open for iframe safety).
 */
export function downloadGstInvoice(order: OrderRecord): void {
  if (typeof window === 'undefined') return;

  const totalPaise =
    order.totalPaise > 0 ? order.totalPaise : order.totalInr * 100;
  const subtotalPaise =
    order.subtotalPaise > 0 ? order.subtotalPaise : order.subtotalInr * 100;
  const shippingPaise =
    order.shippingPaise > 0 ? order.shippingPaise : order.shippingInr * 100;
  const couponDiscountPaise = order.couponDiscountPaise ?? 0;
  const savingsPaise =
    order.savingsPaise > 0 ? order.savingsPaise : order.savingsInr * 100;

  // Inclusive Indian apparel GST breakdown (12% GST included in MRP)
  const taxableValuePaise = Math.round(totalPaise / 1.12);
  const totalGstPaise = totalPaise - taxableValuePaise;
  const cgstPaise = Math.round(totalGstPaise / 2);
  const sgstPaise = totalGstPaise - cgstPaise;

  const invoiceNo =
    order.invoiceNumber || order.orderNumber.replace(/^ZL-/, 'INV-ZL-');
  const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const rowsHtml = order.items
    .map((item, idx) => {
      const unitPaise =
        item.unitPricePaise > 0
          ? item.unitPricePaise
          : item.unitPriceInr * 100;
      const lineTotal = unitPaise * item.quantity;
      const variantParts = [
        item.purchaseMode === 'individual' ? 'Individual Piece' : 'Complete Set',
        `Size: ${item.selectedSize}`,
        item.selectedBangleSize ? `Bangle: ${item.selectedBangleSize}` : '',
      ].filter(Boolean);

      return `
        <tr>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5;">${idx + 1}</td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5;">
            <div style="font-weight: 600; color: #30251F;">${escapeHtml(item.productName)}</div>
            <div style="font-size: 12px; color: #6B574B; margin-top: 2px;">${escapeHtml(variantParts.join(' · '))}</div>
          </td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5; text-align: center;">6211</td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5; text-align: center;">${item.quantity}</td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5; text-align: right;">${escapeHtml(formatPaise(unitPaise))}</td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #E8D9C5; text-align: right; font-weight: 600;">${escapeHtml(formatPaise(lineTotal))}</td>
        </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tax Invoice ${escapeHtml(invoiceNo)} — Zari &amp; Loom</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; background: #FAF7F2; color: #30251F; margin: 0; padding: 32px; }
    .sheet { max-width: 820px; margin: 0 auto; background: #FFFCF8; border: 1px solid #E8D9C5; padding: 40px; }
    .sans { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E8D9C5; padding-bottom: 24px; }
    .brand { font-size: 28px; letter-spacing: 0.14em; margin: 0; }
    .tagline { font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #8A6E43; margin-top: 6px; }
    .meta { text-align: right; font-size: 13px; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin: 24px 0; font-size: 13px; line-height: 1.6; }
    .label { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #8A6E43; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th { text-align: left; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #6B574B; padding: 10px 8px; border-bottom: 1px solid #30251F; }
    .totals { width: 320px; margin-left: auto; margin-top: 24px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .grand { border-top: 1px solid #30251F; margin-top: 8px; padding-top: 10px; font-size: 16px; font-weight: 700; }
    .footer { margin-top: 36px; padding-top: 18px; border-top: 1px solid #E8D9C5; font-size: 11px; color: #6B574B; line-height: 1.7; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 16px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">ZARI &amp; LOOM</h1>
        <div class="tagline sans">Matching Sets, Made for Her</div>
        <div class="sans" style="font-size: 12px; color: #6B574B; margin-top: 10px;">
          Zari &amp; Loom Atelier Pvt. Ltd.<br/>
          Johari Bazaar Heritage Lane, Jaipur, Rajasthan 302003<br/>
          GSTIN: 08AAACZ4921K1Z5 · care@zariandloom.in
        </div>
      </div>
      <div class="meta sans">
        <div style="font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: #8A6E43;">Tax Invoice (Original)</div>
        <div><strong>Invoice No:</strong> ${escapeHtml(invoiceNo)}</div>
        <div><strong>Order No:</strong> ${escapeHtml(order.orderNumber)}</div>
        <div><strong>Order Date:</strong> ${escapeHtml(orderDate)}</div>
        <div><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)} — ${escapeHtml(formatPaymentStatusLabel(order.paymentStatus))}</div>
        ${order.razorpayPaymentId ? `<div><strong>Razorpay Ref:</strong> ${escapeHtml(order.razorpayPaymentId)}</div>` : ''}
      </div>
    </div>

    <div class="grid sans">
      <div>
        <div class="label">Billed &amp; Shipped To</div>
        <div style="font-weight: 600; color: #30251F;">${escapeHtml(order.customerName)}</div>
        <div>${escapeHtml(order.shippingAddress || order.houseStreet || '')}</div>
        <div>${escapeHtml(order.city)}, ${escapeHtml(order.state)} — ${escapeHtml(order.pincode || '')}</div>
        <div>Mobile: ${escapeHtml(order.customerPhone || '—')}</div>
        <div>Email: ${escapeHtml(order.customerEmail || '—')}</div>
      </div>
      <div>
        <div class="label">Dispatch &amp; Tax Details</div>
        <div><strong>Shipping Tier:</strong> ${escapeHtml(order.shippingMethod === 'express' ? 'Express Atelier Air' : 'Standard Insured Delivery')}</div>
        <div><strong>Order Status:</strong> ${escapeHtml(order.status)}</div>
        <div><strong>Place of Supply:</strong> ${escapeHtml(order.state)}</div>
        <div><strong>Taxable Value:</strong> ${escapeHtml(formatPaise(taxableValuePaise))}</div>
        <div><strong>CGST (6%) + SGST (6%):</strong> ${escapeHtml(formatPaise(cgstPaise))} + ${escapeHtml(formatPaise(sgstPaise))}</div>
      </div>
    </div>

    <table class="sans">
      <thead>
        <tr>
          <th style="width: 36px;">#</th>
          <th>Creation &amp; Description</th>
          <th style="text-align: center;">HSN</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Unit Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="totals sans">
      <div class="totals-row"><span>Items Subtotal</span><span>${escapeHtml(formatPaise(subtotalPaise))}</span></div>
      ${savingsPaise > 0 ? `<div class="totals-row" style="color: #8A6E43;"><span>Matching Set Savings</span><span>−${escapeHtml(formatPaise(savingsPaise))}</span></div>` : ''}
      ${couponDiscountPaise > 0 ? `<div class="totals-row" style="color: #8A6E43;"><span>Coupon (${escapeHtml(order.couponCode || '')})</span><span>−${escapeHtml(formatPaise(couponDiscountPaise))}</span></div>` : ''}
      <div class="totals-row"><span>Insured Shipping</span><span>${shippingPaise === 0 ? 'Complimentary' : escapeHtml(formatPaise(shippingPaise))}</span></div>
      <div class="totals-row grand"><span>Total Payable (Incl. GST)</span><span>${escapeHtml(formatPaise(totalPaise))}</span></div>
    </div>

    <div class="footer sans">
      This is a computer-generated GST tax invoice issued by Zari &amp; Loom Atelier Pvt. Ltd. and does not require a physical signature.
      Returns and exchanges are accepted within 7 days of delivery for unworn garments with original tags and jewellery packaging intact.
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `ZariLoom-Invoice-${order.orderNumber}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
