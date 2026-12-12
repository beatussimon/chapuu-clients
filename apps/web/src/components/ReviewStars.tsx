import { useId } from 'react';
import { Star } from 'lucide-react';
import './ReviewStars.css';

const ratings = [
    { score: 1, label: 'Dissatisfied' },
    { score: 2, label: 'Fair' },
    { score: 3, label: 'Just okay' },
    { score: 4, label: 'Very good' },
    { score: 5, label: 'Perfect' },
];

export function ReviewStar({ size, filled = true }: { size: number; filled?: boolean }) {
    return <Star size={size} aria-hidden="true" className={filled ? 'review-star review-star-filled' : 'review-star'} />;
}

// Draw the reactions consistently even on devices without a color emoji font.
function RatingReaction({ score }: { score: number }) {
    const mouths = ['M8 22Q16 12 24 22', 'M9 21Q16 17 23 21', 'M10 21H22', 'M8 19Q16 28 24 19', 'M7 18H25C23 29 9 29 7 18Z'];
    return <svg className="review-rating-emoji" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#ffc442" />
        <g fill="#552709">
            {[10, 22].map(x => score === 5 ?
                <path key={x} transform={`translate(${x},11)`} d="M0-6 1.7-2 6-1.6 2.8 1.1 3.7 5 0 3 -3.7 5 -2.8 1.1 -6-1.6 -1.7-2Z" /> :
                <ellipse key={x} cx={x} cy="12" rx="1.7" ry={score === 1 ? 1 : 2.3} />)}
            <path d={mouths[score - 1]} fill={score === 5 ? 'currentColor' : 'none'} stroke="#552709" strokeWidth="2" strokeLinecap="round" color="#552709" />
        </g>
    </svg>;
}

export function ReviewRatingPicker({ value, onChange }: { value: number; onChange: (score: number) => void }) {
    const name = useId();
    const selected = ratings.find(rating => rating.score === value);

    return (
        <fieldset className="min-w-0">
            <legend className="sr-only">Star rating</legend>
            <div className="review-rating-row">
                <div className="review-rating-stars">
                    {ratings.map(({ score }) => (
                        <label key={score} className="review-rating-option">
                            <input type="radio" name={name} value={score} checked={value === score}
                                onChange={() => onChange(score)} aria-label={score + ' out of 5 stars'} required />
                            <span className="review-rating-target">
                                <ReviewStar size={22} filled={value >= score} />
                            </span>
                        </label>
                    ))}
                </div>
                <div className="review-rating-feedback" role="status">
                    {selected ? (
                        <>
                            <RatingReaction key={selected.score} score={selected.score} />
                            <span>{selected.label}</span>
                        </>
                    ) : <span>Select a star rating</span>}
                </div>
            </div>
        </fieldset>
    );
}
