import { useLocation, useNavigate } from 'react-router-dom';

export function useOpenProduct() {
    const background = useLocation();
    const navigate = useNavigate();
    return ({ id }: { id: number }) => navigate('/products/' + id, { state: { background } });
}
