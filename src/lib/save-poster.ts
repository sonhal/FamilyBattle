// Turns the on-page poster SVG into a PNG in the browser, for sharing and saving.
// Goes through a data: URL because the CSP allows those for images but not blob:.

export async function posterPng(svg: SVGSVGElement): Promise<Blob> {
	const { width, height } = svg.viewBox.baseVal;
	const copy = svg.cloneNode(true) as SVGSVGElement;
	copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
	copy.setAttribute('width', String(width));
	copy.setAttribute('height', String(height));

	const img = new Image();
	img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
		new XMLSerializer().serializeToString(copy)
	)}`;
	await img.decode();

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
	return new Promise((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
	);
}

export function download(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
