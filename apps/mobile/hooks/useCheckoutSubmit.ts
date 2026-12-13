import { randomUUID } from 'expo-crypto';
import { attachReceipt } from '../utils/receipt';
import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import apiClient from '../services/api';
import { CustomAlert } from '../components/CustomAlert';
import { quoteCart, remainingCart } from '../../web/src/utils/pricing/price';
import { useUser } from '../context/UserContext';
import { CartItem } from '../types';
import { triggerLightHaptic, triggerNotificationHaptic } from './useHaptics';

export function useCheckoutSubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const sending = useRef(false);
  const retry = useRef<{ signature: string; key: string } | null>(null);
  const router = useRouter();
  const { cart: fullCart, updateCart, updateActiveOrderCount, activeOrderCount, token, userRole } = useUser();

  const handleCheckout = async ({
    cart,
    storeId,
    orderMethod,
    paymentMessage,
    isInstantPayment,
    receiptUri,
    deliveryLocation,
    deliveryLatitude,
    deliveryLongitude,
    deliveryDirections,
    phoneNumber,
    isScheduled,
    scheduledTime,
    prepTimeOption,
    scheduledStartTime,
    activeReservation,
    setActiveReservation,
    selectedTable,
    storeConfig
  }: {
    cart: CartItem[];
    storeId: string;
    orderMethod: 'DELIVERY' | 'PICKUP' | 'DINE_IN';
    paymentMessage: string;
    isInstantPayment: boolean;
    receiptUri: string | null;
    deliveryLocation: string;
    deliveryLatitude: number | null;
    deliveryLongitude: number | null;
    deliveryDirections: string;
    phoneNumber: string;
    isScheduled: boolean;
    scheduledTime: Date;
    prepTimeOption: 'DYNAMIC' | 'CUSTOM';
    scheduledStartTime: Date;
    activeReservation: number | null;
    setActiveReservation: (r: number | null) => void;
    selectedTable: string;
    storeConfig: any;
  }) => {
    if (sending.current || cart.length === 0) return;
    if (!isInstantPayment && !receiptUri) {
      CustomAlert.alert('Missing receipt', 'Choose a clear receipt image and wait for the preview.');
      return;
    }

    if (orderMethod === 'DELIVERY') {
      if (!deliveryLocation.trim()) {
        CustomAlert.alert("Missing Details", "Please provide a delivery location.");
        return;
      }
      const digitsPhone = phoneNumber.replace(/\D/g, '');
      if (digitsPhone.length !== 9) {
        CustomAlert.alert("Invalid Phone Number", "Please provide a valid 9-digit phone number.");
        return;
      }
    }

    if (orderMethod === 'DINE_IN' && !activeReservation) {
      const tableRequired = storeConfig?.requires_table_for_dine_in !== false;
      if (tableRequired && !selectedTable) {
        CustomAlert.alert("Missing Details", "Please select a table to dine in.");
        return;
      }
    }

    if (!isInstantPayment && !paymentMessage.trim()) {
      CustomAlert.alert("Missing Details", "Please provide a Transaction ID or Proof of Payment.");
      return;
    }

    if (isScheduled) {
      if (!scheduledTime) {
        CustomAlert.alert("Missing Details", "Please select a target completion time for scheduling.");
        return;
      }
      const targetDate = new Date(scheduledTime);
      if (targetDate <= new Date()) {
        CustomAlert.alert("Invalid Schedule Time", "Scheduled time must be in the future.");
        return;
      }
      if (prepTimeOption === 'CUSTOM') {
        if (!scheduledStartTime) {
          CustomAlert.alert("Missing Details", "Please select a preparation start time.");
          return;
        }
        const startDate = new Date(scheduledStartTime);
        if (startDate <= new Date()) {
          CustomAlert.alert("Invalid Schedule Time", "Preparation start time must be in the future.");
          return;
        }
        if (startDate >= targetDate) {
          CustomAlert.alert("Invalid Schedule Time", "Preparation start time must be before the target delivery/pickup time.");
          return;
        }
      }
    }

    triggerLightHaptic();
    sending.current = true;
    setIsSubmitting(true);

    try {
      const quote = quoteCart(cart, isInstantPayment ? null : storeConfig);
      const orderItems = cart.map(item => ({
        selected_options: item.selected_options ?? {},
        expected_unit_price: quote.unitPrice(item),
        product: item.product?.id,
        quantity: item.quantity,
      }));

      const payload: any = {
        store: parseInt(storeId, 10),
        fulfillment_mode: activeReservation ? 'RESERVATION' : orderMethod,
        payment_message: isInstantPayment ? 'Instant Payment (Walk-in)' : paymentMessage,
        is_instant_payment: isInstantPayment,
        expected_discount: quote.discount,
        items: orderItems,
      };

      if (orderMethod === 'DELIVERY') {
        const digitsPhone = phoneNumber.replace(/\D/g, '');
        payload.customer_phone = `+255${digitsPhone}`;
        payload.delivery_location = deliveryLocation;
        if (deliveryLatitude) payload.delivery_latitude = parseFloat(deliveryLatitude.toFixed(6));
        if (deliveryLongitude) payload.delivery_longitude = parseFloat(deliveryLongitude.toFixed(6));
        if (deliveryDirections) payload.delivery_directions = deliveryDirections;
      } else if (orderMethod === 'DINE_IN') {
        if (selectedTable) {
          payload.table = parseInt(selectedTable, 10);
        }
      }

      if (activeReservation) {
        payload.reservation = activeReservation;
      }

      if (isScheduled) {
        payload.scheduled_time = scheduledTime.toISOString();
        payload.prep_time_option = prepTimeOption;
        if (prepTimeOption === 'CUSTOM') {
          payload.scheduled_start_time = scheduledStartTime.toISOString();
        }
      }

      const encoded = JSON.stringify(payload);
      const signature = JSON.stringify([encoded, isInstantPayment ? null : receiptUri]);
      if (retry.current?.signature !== signature) retry.current = { signature, key: randomUUID() };
      const key = retry.current.key;
      let body = payload;
      if (!isInstantPayment && receiptUri) {
        body = new FormData();
        body.append('order_payload', encoded);
        await attachReceipt(body, receiptUri);
      }
      const res = await apiClient.post('/orders/?confirmation=id', body, {
        headers: { 'Idempotency-Key': key },
      });
      if (!res.data?.id) throw new Error('No order confirmation. Retry with the same receipt.');
      retry.current = null;

      // Clear only the store that accepted this order.
      updateCart(remainingCart(fullCart, storeId));
      
      // Attempt to clear active reservation if it was used
      if (orderMethod === 'DINE_IN' && activeReservation) {
        setActiveReservation(null);
      }

      // Optimistically update order count
      if (token && userRole === 'CUSTOMER') {
        updateActiveOrderCount(activeOrderCount + 1);
      }

      triggerNotificationHaptic('success');

      router.replace(`/order/confirmation/${res.data.id}` as any);
    } catch (err: any) {
      const data = err?.response?.data;
      const message = data && typeof data === 'object' && Object.values(data).flat(2).find(v => typeof v === 'string');
      const detail = message || err?.message || 'Failed to place order. Please try again.';
      CustomAlert.alert("Checkout Failed", detail);
    } finally {
      sending.current = false;
      setIsSubmitting(false);
    }
  };

  return { handleCheckout, isSubmitting };
}
