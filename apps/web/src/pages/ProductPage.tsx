import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import ProductDetailsModal from '../components/ProductDetailsModal';
import { useCurrency } from '../utils/useCurrency';

export default function ProductPage() {
    const id = Number(useParams().id);
    const navigate = useNavigate();
    const { state } = useLocation();
    const { formatPrice } = useCurrency();
    if (!Number.isSafeInteger(id) || id <= 0) return <Navigate to="/" replace />;
    return <ProductDetailsModal key={id} productId={id} formatPrice={formatPrice}
        onRelated={next => navigate('/products/' + next.id, { replace: true, state })}
        onClose={() => state?.background ? navigate(-1) : navigate('/', { replace: true })} />;
}
