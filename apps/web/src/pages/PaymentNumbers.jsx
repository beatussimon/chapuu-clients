import ProviderMark from '../components/ProviderMark';
import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PaymentNumbers({numbers, seller = false}) {
    if (!numbers?.length) return <p role="status">{seller
        ? 'Add a payment number in store settings under Payment Methods to accept reservations.'
        : 'No payment numbers available. Contact the restaurant before paying. If you already paid, submit your receipt below.'}</p>;
    return <div className="grid gap-3">
        <small>{seller ? 'From store payment methods' : numbers.length > 1 ? 'Pay using one of these numbers' : 'Pay to'}</small>
        {numbers.map(({provider,account_name,account_number,logo_url},index) =>
            <div key={index} className="flex gap-3 items-center justify-between">
                <ProviderMark name={provider} logo={logo_url}/>
                <div className="min-w-0 flex-1">
                    <span>{provider}</span>
                    <strong className="block select-all text-lg tabular-nums">{account_number}</strong>
                    {account_name && <small>Account name · {account_name}</small>}
                </div>
                {!seller && <button type="button" className="!p-3" aria-label={'Copy '+provider+' number'} onClick={async()=>{
                    try {
                        await navigator.clipboard.writeText(account_number);
                        toast.success('Number copied');
                    } catch {
                        toast.error('Select the number to copy it.');
                    }
                }}><Copy size={18}/></button>}
            </div>)}
    </div>;
}
