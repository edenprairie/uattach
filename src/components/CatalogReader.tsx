"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Document, Page, pdfjs } from 'react-pdf';
import { ProductFinder } from './ProductFinder';
import { catalogs } from '@/lib/catalog';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

import type { Product } from '@/lib/types';

export function CatalogReader({ products }: { products: Product[] }) {
    const [catalog, setCatalog] = useState(catalogs[0]);
    return (
        <>
            {catalogs.length > 1 && (
                <nav className="catalog-tabs" aria-label="Product categories">
                    {catalogs.map(entry => (
                        <button key={entry.id} type="button" aria-pressed={entry.id === catalog.id} onClick={() => setCatalog(entry)}>
                            {entry.name}
                        </button>
                    ))}
                </nav>
            )}
            <CatalogBook key={catalog.id} catalog={catalog} products={products} />
        </>
    );
}

function CatalogBook({ catalog, products }: { catalog: typeof catalogs[number]; products: Product[] }) {
    const { user, isLoading } = useAuth();
    const { addToCart, items, syncCartWithProducts } = useCart();
    const viewerRef = useRef<HTMLDivElement>(null);
    const variantSelectRef = useRef<HTMLSelectElement>(null);
    const [viewerWidth, setViewerWidth] = useState(800);
    const [pageCount, setPageCount] = useState(0);
    const [pageNumber, setPageNumber] = useState(1);
    const [zoom, setZoom] = useState(1);
    const [selectedId, setSelectedId] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [pageTurn, setPageTurn] = useState(false);
    const [added, setAdded] = useState(false);

    useEffect(() => {
        syncCartWithProducts(products);
    }, [syncCartWithProducts, products]);

    useEffect(() => {
        const element = viewerRef.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setViewerWidth(entry.contentRect.width));
        observer.observe(element);
        return () => observer.disconnect();
    }, [isLoading, user]);

    const skidsteer = catalog.id === 'skidsteer';
    const title = catalog.pages[pageNumber - 1];
    const variants = products.filter(product =>
        product.pdfUrl === catalog.pdfUrl + '#page=' + pageNumber ||
        (pageNumber === 1 && product.pdfUrl === catalog.pdfUrl)
    );
    const selectedProduct = variants.find((product) => product.id === selectedId) ?? variants[0];
    const selectedQuantity = items.find((item) => item.product.id === selectedProduct?.id)?.quantity ?? 0;
    const pageWidth = Math.max(260, Math.min(840, viewerWidth - 82)) * zoom;

    const goToPage = useCallback((nextPage: number) => {
        if (nextPage < 1 || nextPage > pageCount) return;
        setSelectedId('');
        setAdded(false);
        setQuantity(1);
        setPageTurn(true);
        setPageNumber(nextPage);
        window.setTimeout(() => setPageTurn(false), 450);
    }, [pageCount]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
            if (event.key === 'ArrowLeft') goToPage(pageNumber - 1);
            if (event.key === 'ArrowRight') goToPage(pageNumber + 1);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [goToPage, pageNumber]);

    const handleAdd = () => {
        addToCart(selectedProduct, quantity);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 4500);
    };

    const navigation = (
        <div className="book-nav">
            <button type="button" aria-label="Previous page" disabled={pageNumber <= 1} onClick={() => goToPage(pageNumber - 1)}>←</button>
            <span>PAGE {pageCount ? pageNumber : '–'} / {pageCount || '–'}</span>
            <button type="button" aria-label="Next page" disabled={!pageCount || pageNumber >= pageCount} onClick={() => goToPage(pageNumber + 1)}>→</button>
        </div>
    );

    if (isLoading) return <div className="route-loading">Opening the member catalog…</div>;

    if (!user || user.role === 'buyer') {
        return (
            <div className="auth-gate">
                <p className="eyebrow"><span /> PARTNER CATALOG</p>
                <h1>{user ? 'This catalog is for Uattach members.' : 'Sign in to open the catalog.'}</h1>
                <p>{user ? 'Your customer account does not have access to the wholesale member catalog.' : 'Approved Uattach members can browse product pages, build quantity lists, and review estimated load weights.'}</p>
                <Link className="button button-red" href={user ? '/customer' : '/login?next=/catalog'}>{user ? 'Go to customer area' : 'Member sign in'} <span>↗</span></Link>
            </div>
        );
    }

    return (
        <div>
            <div className="page-kicker">
                <div><p className="eyebrow"><span /> MEMBER PRODUCT BOOK</p><h1 className="catalog-title">{catalog.name}</h1></div>
                <Link href="/order" className="header-order-link">Order list <span aria-hidden="true">→</span></Link>
            </div>
            <p className="catalog-lead">Browse all {catalog.pages.length} pages or jump directly to a product.</p>

            {skidsteer && <ProductFinder catalog={catalog} products={products} ready={pageCount > 0}
                onOpen={(page, id) => {
                    goToPage(page);
                    if (id) setSelectedId(id);
                    viewerRef.current?.closest('section')?.focus();
                }} />}

            <div className="book-layout">
                <section tabIndex={-1} className="book-stage" aria-label="PDF product catalog viewer">
                    <div className="book-toolbar">
                        <select className="book-toolbar-title" aria-label="Jump to product" value={pageNumber} onChange={event => goToPage(Number(event.target.value))}>
                            {catalog.pages.map((name, index) => <option key={name} value={index + 1}>{index + 1}. {name}</option>)}
                        </select>
                        {navigation}
                        <div className="book-tools" aria-label="PDF zoom controls">
                            <button type="button" aria-label="Zoom out" disabled={zoom <= .75} onClick={() => setZoom((value) => Math.max(.75, value - .15))}>−</button>
                            <button type="button" aria-label="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
                            <button type="button" aria-label="Zoom in" disabled={zoom >= 1.6} onClick={() => setZoom((value) => Math.min(1.6, value + .15))}>+</button>
                            <a className="book-open-link" href={catalog.pdfUrl + '#page=' + pageNumber} target="_blank" rel="noreferrer" aria-label="Open PDF in a new tab">↗</a>
                        </div>
                    </div>
                    <div className="book-viewer" ref={viewerRef}>
                        <Document
                            file={catalog.pdfUrl}
                            onLoadSuccess={({ numPages }) => setPageCount(numPages)}
                            loading={<div className="book-viewer-loading">Preparing catalog page…</div>}
                            error={<div className="book-viewer-loading">This catalog page could not be loaded.</div>}
                        >
                            <div className={`book-paper ${pageTurn ? 'book-paper-turn' : ''}`} key={pageNumber}>
                                <Page pageNumber={pageNumber} width={pageWidth} renderTextLayer={false} renderAnnotationLayer={false} />
                                {selectedProduct && <button
                                    type="button"
                                    className="page-product-hotspot"
                                    aria-label={`Select ${title}`}
                                    onClick={() => {
                                        variantSelectRef.current?.focus();
                                        if (window.innerWidth <= 720) document.querySelector('.book-order-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }}
                                >
                                    <span>Select product</span>
                                </button>}
                            </div>
                        </Document>
                    </div>
                    {navigation}
                </section>

                <aside className="book-order-card">
                    <p className="eyebrow"><span /> PAGE {pageNumber}</p>
                    <h2>{title}</h2>
                    {!selectedProduct ? <p>{skidsteer && pageNumber === 17 ? 'Contact Uattach with dimensions D, B, F and C for a custom cutting edge.' : 'Contact Uattach to confirm the model and shipping weight before ordering.'}</p> : <>
                    {skidsteer && pageNumber <= 3 && <p>Includes the bolt-on cutting edge.{pageNumber === 2 && ' Contact Uattach for 74EXT weight confirmation.'}</p>}
                    {skidsteer && pageNumber === 8 && <p>Frame weight only. Confirm tine options with Uattach.</p>}
                    <label className="form-field"><span>Model</span>
                        <select ref={variantSelectRef} value={selectedProduct.id} onChange={(event) => { setSelectedId(event.target.value); setAdded(false); }}>
                            {variants.map((product) => <option key={product.id} value={product.id}>{product.name.split(' - ').pop()}</option>)}
                        </select>
                    </label>
                    <label className="form-field"><span>Quantity</span><input type="number" min="1" max="999" value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(999, Number(event.target.value) || 1)))} /></label>
                    <div className="book-weight-note"><span>Each unit</span><strong>{Math.round(selectedProduct.weightKg / 0.45359237).toLocaleString()} lb / {selectedProduct.weightKg.toLocaleString()} kg</strong></div>
                    <button className="book-add" type="button" onClick={handleAdd}>Add {quantity} to order</button>
                    {added ? <p className="book-added" role="status">Added. {selectedQuantity} of this model are now in your order.</p> : null}
                    </>}
                    <Link href="/order" className="book-order-link"><span>Review order list</span><span>{items.reduce((sum, item) => sum + item.quantity, 0)} items →</span></Link>
                    <p className="book-hint">Container weights are planning estimates. Uattach confirms final shipping details after receiving your request.</p>
                </aside>
            </div>
        </div>
    );
}
