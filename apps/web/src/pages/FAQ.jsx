import React, { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, HelpCircle, Mail, Phone, MessageSquare } from 'lucide-react';
import apiClient from '../api/client';

export default function FAQ() {
    const [openFaq, setOpenFaq] = useState(null);
    const [supportConfig, setSupportConfig] = useState({
        support_phone: '+255 700 000 000',
        support_email: 'support@chapuu.co.tz',
        support_sms: '+255 700 000 000',
        support_whatsapp: '255700000000'
    });

    useEffect(() => {
        apiClient.get('/system-support/')
            .then(res => {
                if (res.data) {
                    setSupportConfig(res.data);
                }
            })
            .catch(err => console.error("Failed to fetch system support config in FAQ", err));
    }, []);

    const faqs = [
        { q: "How does table reservation work?", a: "Simply browse restaurants, select an available time, and your table is instantly secured. You can optionally pre-order your meals so they are prepared right as you arrive." },
        { q: "Can I order food without a reservation?", a: "Yes! You can order for Pickup or Delivery, or simply scan a table's QR code when you walk in to start a Dine-In session instantly." },
        { q: "How do loyalty points work?", a: "For every $1 you spend on the platform, you earn 1 loyalty point. These points are automatically tracked in your Customer Dashboard." },
        { q: "Is my payment information secure?", a: "Absolutely. We use enterprise-grade encryption and secure payment gateways. Our staff never sees your raw payment details." },
        { q: "I'm a restaurant owner. How do I join?", a: "Currently, our platform is invite-only for vendors to ensure quality. Contact our support team to request a vendor application." }
    ];

    return (
        <div className="w-full max-w-4xl mx-auto py-8 sm:py-12 px-4 [overflow-wrap:anywhere] min-h-[70vh]">
            <div className="text-center mb-10">
                <div className="inline-flex items-center justify-center p-4 bg-primary-500/10 rounded-full mb-6 relative">
                    <div className="absolute inset-0 bg-primary-500/20 blur-xl rounded-full"></div>
                    <HelpCircle size={48} className="text-ui-info-text relative z-10" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-ui-text mb-4">Frequently Asked Questions</h1>
                <p className="text-base text-ui-muted leading-relaxed max-w-2xl mx-auto">Got questions? We've got answers. Everything you need to know about the Chapuu platform.</p>
            </div>

            <div className="space-y-4">
                {faqs.map((faq, idx) => (
                    <div key={idx} className="bg-ui-panel rounded-2xl overflow-hidden">
                        <button
                            type="button"
                            aria-expanded={openFaq === idx}
                            onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                            className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-ui-inset focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus"
                        >
                            <span className="text-lg font-semibold text-ui-text">{faq.q}</span>
                            <Motion.div className="shrink-0" animate={{ rotate: openFaq === idx ? 180 : 0 }}>
                                <ChevronDown className="text-ui-text" />
                            </Motion.div>
                        </button>

                        <AnimatePresence>
                            {openFaq === idx && (
                                <Motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden"
                                >
                                    <div className="px-4 sm:px-6 pb-5 pt-2 text-ui-text leading-relaxed max-w-[65ch]">
                                        {faq.a}
                                    </div>
                                </Motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ))}
            </div>

            <div className="mt-10 text-center bg-ui-panel rounded-3xl p-4 sm:p-8">
                <h2 className="text-xl sm:text-2xl font-bold text-ui-text mb-2">Report an Issue or Get Support</h2>
                <p className="text-ui-muted mb-6 max-w-[65ch] mx-auto leading-relaxed">
                    If you face any delivery issues, reckless service, or policy violations, please report it immediately. Our support team is available 24/7.
                </p>
                
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
                    <a 
                        href={`tel:${supportConfig.support_phone}`} 
                        className="flex flex-col min-w-0 items-center justify-center p-4 bg-ui-inset rounded-xl hover:bg-ui-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                    >
                        <div className="w-12 h-12 rounded-full bg-ui-panel flex items-center justify-center text-ui-info-text mb-3">
                            <Phone size={24} />
                        </div>
                        <span className="text-lg font-semibold text-ui-text mb-1">Call Us</span>
                        <span className="text-base text-ui-muted underline underline-offset-2">{supportConfig.support_phone}</span>
                    </a>

                    <a 
                        href={`mailto:${supportConfig.support_email}?subject=Report%20an%20Issue`} 
                        className="flex flex-col min-w-0 items-center justify-center p-4 bg-ui-inset rounded-xl hover:bg-ui-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                    >
                        <div className="w-12 h-12 rounded-full bg-ui-panel flex items-center justify-center text-ui-info-text mb-3">
                            <Mail size={24} />
                        </div>
                        <span className="text-lg font-semibold text-ui-text mb-1">Email Support</span>
                        <span className="text-base text-ui-muted underline underline-offset-2">{supportConfig.support_email}</span>
                    </a>

                    <a 
                        href={`sms:${supportConfig.support_sms}?body=I%20want%20to%20report%20an%20issue%20with%20my%20order`} 
                        className="flex flex-col min-w-0 items-center justify-center p-4 bg-ui-inset rounded-xl hover:bg-ui-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                    >
                        <div className="w-12 h-12 rounded-full bg-ui-panel flex items-center justify-center text-ui-info-text mb-3">
                            <MessageSquare size={24} />
                        </div>
                        <span className="text-lg font-semibold text-ui-text mb-1">SMS Support</span>
                        <span className="text-base text-ui-muted underline underline-offset-2">{supportConfig.support_sms}</span>
                    </a>
                </div>
            </div>
        </div>
    );
}
