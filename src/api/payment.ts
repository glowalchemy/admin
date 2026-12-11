import axios from 'axios';
import { API_ORIGIN } from '@/lib/apiClient';

const API_BASE_URL = `${API_ORIGIN}/api`;

function authHeaders() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface PaymentMethod {
  id: string;
  type: 'phonepe' | 'paytm' | 'googlepay' | 'upi' | 'card' | 'netbanking';
  name: string;
  icon: string;
  enabled: boolean;
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: 'pending' | 'processing' | 'under_review' | 'completed' | 'failed' | 'expired' | 'partially_refunded' | 'refunded' | 'cancelled';
  transactionId?: string;
  verifiedUTR?: string;
  paymentReference?: string;
  verificationStatus?: string;
  verificationSource?: string;
  reconciliationStatus?: string;
  refundStatus?: string;
  expiresAt?: string;
  upiId?: string;
  paymentMode?: string;
  payerVpa?: string;
  merchantTransactionId?: string;
  gatewayResponse?: Record<string, unknown>;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: number;
    paymentMethod?: string;
  } | null;
  shipment?: {
    id: string;
    awbNumber: string;
    courierName: string;
    trackingUrl: string;
    status: string;
    shiprocketRawStatus?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  refundedAt?: string;
  failureReason?: string;
}

export interface CreatePaymentRequest {
  orderId: string;
  userId: string;
  amount: number;
  currency?: string;
  paymentMethod: string;
  customerInfo: {
    name: string;
    email: string;
    phone: string;
  };
  returnUrl?: string;
  cancelUrl?: string;
}

export interface RefundRequest {
  transactionId: string;
  amount?: number;
  reason: string;
  notifyCustomer?: boolean;
}

export const paymentAPI = {
  // Get all available payment methods
  getPaymentMethods: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/payments/methods`, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching payment methods:', error);
      throw error;
    }
  },

  // Create a new payment
  createPayment: async (paymentData: CreatePaymentRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/create`, paymentData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error creating payment:', error);
      throw error;
    }
  },

  // Process PhonePe payment
  processPhonePePayment: async (paymentData: CreatePaymentRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/phonepe`, paymentData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error processing PhonePe payment:', error);
      throw error;
    }
  },

  // Process Paytm payment
  processPaytmPayment: async (paymentData: CreatePaymentRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/paytm`, paymentData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error processing Paytm payment:', error);
      throw error;
    }
  },

  // Process Google Pay payment
  processGooglePayPayment: async (paymentData: CreatePaymentRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/googlepay`, paymentData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error processing Google Pay payment:', error);
      throw error;
    }
  },

  // Process UPI payment
  processUPIPayment: async (paymentData: CreatePaymentRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/upi`, paymentData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error processing UPI payment:', error);
      throw error;
    }
  },

  // Get payment status
  getPaymentStatus: async (transactionId: string) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/payments/status/${transactionId}`, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching payment status:', error);
      throw error;
    }
  },

  // Get all transactions (admin)
  getAllTransactions: async (filters: {
    status?: string;
    paymentMethod?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    try {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.paymentMethod) params.append('paymentMethod', filters.paymentMethod);
      if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.append('dateTo', filters.dateTo);
      if (filters.search) params.append('search', filters.search);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());

      const response = await axios.get(`${API_BASE_URL}/payments/transactions?${params.toString()}`, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching transactions:', error);
      throw error;
    }
  },

  // Get payment stats (admin)
  getPaymentStats: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/payments/stats`, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching payment stats:', error);
      throw error;
    }
  },

  // Get user transactions
  getUserTransactions: async (userId: string, filters: {
    status?: string;
    paymentMethod?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    try {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.paymentMethod) params.append('paymentMethod', filters.paymentMethod);
      if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.append('dateTo', filters.dateTo);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());

      const response = await axios.get(`${API_BASE_URL}/payments/user/${userId}?${params.toString()}`, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching user transactions:', error);
      throw error;
    }
  },

  // Refund payment
  refundPayment: async (refundData: RefundRequest) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/refund`, refundData, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error processing refund:', error);
      throw error;
    }
  },

  // Cancel payment
  cancelPayment: async (transactionId: string, reason: string) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/payments/cancel/${transactionId}`, { reason }, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error cancelling payment:', error);
      throw error;
    }
  },

  // Verify payment webhook
  verifyWebhook: async (webhookData: Record<string, unknown>, signature: string) => {
    try {
      const response = await axios.post('/api/payments/webhook/verify', {
        data: webhookData,
        signature
      });
      return response.data;
    } catch (error) {
      console.error('Error verifying webhook:', error);
      throw error;
    }
  },

  downloadReceipt: async (paymentId: string) => {
    const response = await axios.get(`${API_BASE_URL}/payments/${paymentId}/receipt`, {
      headers: authHeaders(),
      responseType: 'blob',
    });
    return response;
  },

  // Sync AWB from Shiprocket for a shipment
  syncShipmentAwb: async (shipmentId: string) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/admin/shipments/${shipmentId}/sync-awb`, null, {
        headers: authHeaders(),
      });
      return response.data;
    } catch (error) {
      console.error('Error syncing AWB:', error);
      throw error;
    }
  },
};

// Shiprocket shipping management (admin shipping router)
const shippingAPI = {
  getServiceability: async (orderId: string, cod = false) => {
    const response = await axios.get(`${API_BASE_URL}/admin/shipping/orders/${orderId}/serviceability`, {
      headers: authHeaders(),
      params: { cod: cod ? 1 : 0 },
    });
    return response.data;
  },

  createShipment: async (orderId: string, opts?: { courierId?: number; autoAssignAwb?: boolean; schedulePickup?: boolean }) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/orders/${orderId}/shipments`, opts || {}, {
      headers: authHeaders(),
    });
    return response.data;
  },

  listShipments: async (orderId: string) => {
    const response = await axios.get(`${API_BASE_URL}/admin/shipping/orders/${orderId}/shipments`, {
      headers: authHeaders(),
    });
    return response.data;
  },

  assignAwb: async (shipmentId: string, courierId?: number) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/assign-awb`, { courierId }, {
      headers: authHeaders(),
    });
    return response.data;
  },

  schedulePickup: async (shipmentId: string) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/pickup`, {}, {
      headers: authHeaders(),
    });
    return response.data;
  },

  getLabel: async (shipmentId: string) => {
    const response = await axios.get(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/label`, {
      headers: authHeaders(),
    });
    return response.data;
  },

  getManifest: async (shipmentId: string) => {
    const response = await axios.get(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/manifest`, {
      headers: authHeaders(),
    });
    return response.data;
  },

  trackShipment: async (shipmentId: string) => {
    const response = await axios.get(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/track`, {
      headers: authHeaders(),
    });
    return response.data;
  },

  cancelShipment: async (shipmentId: string) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/cancel`, {}, {
      headers: authHeaders(),
    });
    return response.data;
  },

  createReturn: async (orderId: string) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/orders/${orderId}/return`, {}, {
      headers: authHeaders(),
    });
    return response.data;
  },

  syncAwb: async (shipmentId: string) => {
    const response = await axios.post(`${API_BASE_URL}/admin/shipping/shipments/${shipmentId}/sync-awb`, {}, {
      headers: authHeaders(),
    });
    return response.data;
  },
};

export const directUpiAdminAPI = {
  reconcile: async (
    paymentId: string,
    payload: { action: 'confirm' | 'reject'; utr?: string; confirmedAmount?: number; recipientVpa?: string; bankEvidence?: string; reason: string },
  ) => {
    const response = await axios.post(
      `${API_BASE_URL}/admin/payments/direct-upi/${encodeURIComponent(paymentId)}/reconcile`,
      payload,
      { headers: authHeaders() },
    );
    return response.data;
  },
  refund: async (
    paymentId: string,
    payload: { amount: number; refundReference: string; reason: string },
  ) => {
    const response = await axios.post(
      `${API_BASE_URL}/admin/payments/direct-upi/${encodeURIComponent(paymentId)}/refund`,
      payload,
      { headers: authHeaders() },
    );
    return response.data;
  },
};

export { shippingAPI };
