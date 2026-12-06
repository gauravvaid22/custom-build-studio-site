// Keep baseline overview covers when older admin records have no chosen cover.
// An explicitly saved overview cover remains authoritative.
export function applyDefaultListingCovers(products, baselineProducts) {
  const defaults = new Map(baselineProducts.filter(p => p.galleryOverviewCover && p.images?.[0]).map(p => [p.id, p.images[0]]));
  return products.map(product => {
    const cover = defaults.get(product.id);
    if (product.id === 'can-holder-designs' &&
        cover?.src === '/media/shop/can-holder-designs/cover-oak-1200.webp' &&
        product.galleryOverviewCover && product.images?.[0]?.src === '/media/shop/can-holder-designs/cover-1200.webp') {
      // Published admin records can still point to the pre-refresh browser cache key.
      const [previous, ...images] = product.images;
      return { ...product, images: [{ ...previous, src: cover.src }, ...images] };
    }
    if (!cover || product.galleryOverviewCover) return product;
    return { ...product, galleryOverviewCover: true, images: [structuredClone(cover), ...product.images.filter(image => image.src !== cover.src)] };
  });
}
