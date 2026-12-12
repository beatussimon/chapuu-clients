import './ProductPhotoInput.css';
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus, RotateCcw, X } from 'lucide-react';
import OptimizedImage from '../../components/OptimizedImage';

const MIN_ZOOM = 100;
const MAX_ZOOM = 300;
const MAX_OUTPUT_SIZE = 1200;

function getCropRect(image, crop) {
    const size = Math.min(image.width, image.height) * MIN_ZOOM / crop.zoom;
    return {
        size,
        left: Math.max(0, Math.min(crop.x - size / 2, image.width - size)),
        top: Math.max(0, Math.min(crop.y - size / 2, image.height - size)),
    };
}

function centerCrop(image) {
    return { x: image.width / 2, y: image.height / 2, zoom: MIN_ZOOM };
}

async function encodeCrop(image, rect, originalFile) {
    const canvas = document.createElement('canvas');
    const size = Math.max(1, Math.min(MAX_OUTPUT_SIZE, Math.round(rect.size)));
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');

    context.imageSmoothingQuality = 'high';
    context.drawImage(image, rect.left, rect.top, rect.size, rect.size, 0, 0, size, size);

    const type = originalFile.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.92));
    if (!blob) throw new Error('Image encoding failed');

    const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[blob.type];
    const name = originalFile.name.replace(/\.[^.]+$/, '') || 'product-photo';
    return new File([blob], name + '-square.' + extension, { type: blob.type });
}

function ProductPhotoCrop({ file, label, onApply, onDismiss }) {
    const id = useId();
    const dialogRef = useRef(null);
    const imageRef = useRef(null);
    const drag = useRef(null);
    const [image, setImage] = useState(null);
    const [crop, setCrop] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [encodeError, setEncodeError] = useState(false);
    const [encoding, setEncoding] = useState(false);
    const rect = image && crop ? getCropRect(image, crop) : null;

    const attachImage = useCallback(node => {
        if (!node) return;
        const url = URL.createObjectURL(file);
        imageRef.current = node;
        node.src = url;

        return () => {
            imageRef.current = null;
            URL.revokeObjectURL(url);
        };
    }, [file]);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    function loadImage(event) {
        const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
        if (!width || !height) {
            setLoadError(true);
            return;
        }
        const dimensions = { width, height };
        setImage(dimensions);
        setCrop(centerCrop(dimensions));
    }

    function updateCrop(update) {
        if (!image || encoding) return;
        setCrop(current => {
            const next = update(current);
            const bounds = getCropRect(image, next);
            return { x: bounds.left + bounds.size / 2, y: bounds.top + bounds.size / 2, zoom: next.zoom };
        });
    }

    function pan(x, y) {
        updateCrop(current => {
            const { size } = getCropRect(image, current);
            return { ...current, x: current.x - x * size, y: current.y - y * size };
        });
    }

    function startDrag(event) {
        if (!rect || encoding || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }

    function moveDrag(event) {
        if (drag.current?.id !== event.pointerId) return;
        const { width } = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - drag.current.x) / width;
        const y = (event.clientY - drag.current.y) / width;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        pan(x, y);
    }

    function endDrag(event) {
        if (drag.current?.id === event.pointerId) drag.current = null;
    }

    function panWithKeyboard(event) {
        if (!rect || encoding) return;
        const step = event.shiftKey ? 0.1 : 0.02;
        const directions = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        const direction = directions[event.key];
        if (!direction) return;
        event.preventDefault();
        pan(...direction);
    }

    async function applyCrop() {
        if (!rect || !imageRef.current || encoding) return;
        setEncoding(true);
        setEncodeError(false);
        try {
            const result = await encodeCrop(imageRef.current, rect, file);
            if (dialogRef.current?.open) onApply(result);
        } catch {
            if (dialogRef.current?.open) {
                setEncodeError(true);
                setEncoding(false);
            }
        }
    }

    return createPortal(
        <dialog
            ref={dialogRef}
            className="product-photo-crop"
            aria-labelledby={id + '-title'}
            aria-describedby={id + '-help'}
            onCancel={event => {
                event.preventDefault();
                onDismiss();
            }}
        >
            <div className="product-photo-crop-content">
                <header className="product-photo-crop-header">
                    <div>
                        <h2 id={id + '-title'}>Crop product photo</h2>
                        <p id={id + '-help'}>{label}. Drag the photo or use the arrow keys to position it.</p>
                    </div>
                    <button type="button" className="product-photo-icon-button" aria-label="Close crop" onClick={onDismiss}>
                        <X size={20} aria-hidden="true" />
                    </button>
                </header>
                <div
                    className="product-photo-crop-frame"
                    data-ready={Boolean(rect)}
                    tabIndex={rect ? 0 : undefined}
                    role="group"
                    aria-label="Crop position"
                    aria-describedby={id + '-help'}
                    onPointerDown={startDrag}
                    onPointerMove={moveDrag}
                    onLostPointerCapture={endDrag}
                    onKeyDown={panWithKeyboard}
                >
                    <img
                        ref={attachImage}
                        alt=""
                        draggable={false}
                        onLoad={loadImage}
                        onError={() => setLoadError(true)}
                        style={rect ? {
                            width: (100 * image.width / rect.size) + '%',
                            height: (100 * image.height / rect.size) + '%',
                            left: (-100 * rect.left / rect.size) + '%',
                            top: (-100 * rect.top / rect.size) + '%',
                        } : undefined}
                    />
                    {rect && <div className="product-photo-crop-guide" aria-hidden="true" />}
                    {!rect && !loadError && <span role="status">Opening photo…</span>}
                    {loadError && <span role="alert">This photo could not be opened. Please choose another image.</span>}
                </div>
                <div className="product-photo-crop-controls">
                    <div>
                        <label htmlFor={id + '-zoom'}>Zoom</label>
                        <span aria-hidden="true">{crop?.zoom ?? MIN_ZOOM}%</span>
                        <input
                            id={id + '-zoom'}
                            type="range"
                            min={MIN_ZOOM}
                            max={MAX_ZOOM}
                            value={crop?.zoom ?? MIN_ZOOM}
                            aria-valuetext={(crop?.zoom ?? MIN_ZOOM) + '%'}
                            disabled={!rect || encoding}
                            onChange={event => {
                                const zoom = event.currentTarget.valueAsNumber;
                                updateCrop(current => ({ ...current, zoom }));
                            }}
                        />
                    </div>
                    <button type="button" className="product-photo-button" disabled={!rect || encoding} onClick={() => setCrop(centerCrop(image))}>
                        <RotateCcw size={15} aria-hidden="true" /> Reset
                    </button>
                </div>
                {encodeError && <p className="product-photo-error" role="alert">The cropped photo could not be saved. Try again or choose another image.</p>}
                <footer className="product-photo-crop-footer">
                    <button type="button" className="product-photo-button" onClick={onDismiss}>Cancel</button>
                    <button type="button" className="product-photo-button product-photo-primary" disabled={!rect || encoding} onClick={applyCrop}>
                        {encoding ? 'Cropping…' : 'Use cropped photo'}
                    </button>
                </footer>
            </div>
        </dialog>,
        document.body
    );
}

export default function ProductPhotoInput({ id, label, existingSrc, value, onChange }) {
    const [pending, setPending] = useState(null);
    const inputRef = useRef(null);
    const buttonRef = useRef(null);

    const attachPreview = useCallback(node => {
        if (!node || !value) return;
        const url = URL.createObjectURL(value);
        node.src = url;
        return () => URL.revokeObjectURL(url);
    }, [value]);

    function changePhoto(event) {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) setPending(file);
    }

    function closeCrop() {
        setPending(null);
        requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
    }

    const hasPhoto = Boolean(value || existingSrc);

    return (
        <div className="product-photo-field">
            <div className="product-photo-preview">
                {value ? (
                    <img ref={attachPreview} alt={'Cropped ' + label.toLowerCase()} />
                ) : existingSrc ? (
                    <OptimizedImage src={existingSrc} alt={'Current ' + label.toLowerCase()} className="h-full w-full object-cover" wrapperClassName="h-full w-full" eager />
                ) : (
                    <ImagePlus size={24} aria-hidden="true" />
                )}
            </div>
            <div className="product-photo-field-content">
                <label htmlFor={id}>{label}</label>
                <input ref={inputRef} id={id} type="file" accept="image/*" hidden onChange={changePhoto} />
                <button
                    ref={buttonRef}
                    type="button"
                    className="product-photo-button"
                    aria-describedby={id + '-status'}
                    aria-label={(hasPhoto ? 'Replace photo for ' : 'Choose photo for ') + label.toLowerCase()}
                    onClick={() => inputRef.current?.click()}
                >
                    {hasPhoto ? 'Replace photo' : 'Choose photo'}
                </button>
                <p id={id + '-status'} aria-live="polite">{value ? 'Crop ready to save' : existingSrc ? 'Current photo' : 'No photo selected'}</p>
            </div>
            {pending && (
                <ProductPhotoCrop
                    file={pending}
                    label={label}
                    onApply={file => {
                        onChange(file);
                        closeCrop();
                    }}
                    onDismiss={closeCrop}
                />
            )}
        </div>
    );
}
