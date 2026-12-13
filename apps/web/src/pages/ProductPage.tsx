import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import ProductDetailsModal from '../components/ProductDetailsModal';
import { useCurrency } from '../utils/useCurrency';

import { productPath, productReference } from '../utils/publicLinks';

export default function ProductPage() {
    const id = productReference(useParams().id);
    const navigate = useNavigate();
    const { state, pathname } = useLocation();
    const { formatPrice } = useCurrency();
    if (id == null) return <Navigate to="/" replace />;
    return <ProductDetailsModal key={id} productId={id} formatPrice={formatPrice}
        onResolved={product => {
            const canonical = productPath(product);
            if (canonical && canonical !== pathname) navigate(canonical, { replace: true, state });
        }}
        onRelated={next => navigate(productPath(next), { replace: true, state })}
        onClose={() => state?.background ? navigate(-1) : navigate('/', { replace: true })} />;
}
