import { useLocation, useNavigate } from 'react-router-dom';

import { productPath } from '../utils/publicLinks';

export function useOpenProduct() {
    const background = useLocation();
    const navigate = useNavigate();
    return (product: { id: number }) => navigate(productPath(product), { state: { background } });
}
