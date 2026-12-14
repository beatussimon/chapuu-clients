import { useId } from 'react';
import { Star } from 'lucide-react';
import { ratings, mouths, starEye } from '@chapuu/shared/reviewReactions';
import './ReviewStars.css';

export function ReviewStar({ size, filled = true }: { size: number; filled?: boolean }) {
    return <Star size={size} aria-hidden="true" className={filled ? 'review-star review-star-filled' : 'review-star'} />;
}

// Draw the reactions consistently even on devices without a color emoji font.
function RatingReaction({ score }: { score: number }) {
    return <svg className="review-rating-emoji" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#ffc442" />
        <g fill="#552709">
            {[10, 22].map(x => score === 5 ?
                <path key={x} transform={`translate(${x},11)`} d={starEye} /> :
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
