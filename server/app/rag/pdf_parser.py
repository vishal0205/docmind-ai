from io import BytesIO

from pypdf import PdfReader


class PdfParser:
    def extract_pages(self, pdf_bytes: bytes) -> tuple[list[dict[str, int | str]], bool, str]:
        reader = PdfReader(BytesIO(pdf_bytes))
        pages: list[dict[str, int | str]] = []
        page_count = len(reader.pages)

        for index, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append({"page_number": index, "text": text})

        if self._should_run_ocr(pages, page_count):
            ocr_pages = self._extract_pages_with_ocr(pdf_bytes)
            if ocr_pages:
                return ocr_pages, True, "ocr"

        return pages, False, "text"

    def _should_run_ocr(
        self,
        pages: list[dict[str, int | str]],
        page_count: int,
    ) -> bool:
        if page_count == 0:
            return False
        if not pages:
            return True

        extracted_chars = sum(len(str(page["text"]).strip()) for page in pages)
        average_chars = extracted_chars / page_count
        return average_chars < 80

    def _extract_pages_with_ocr(self, pdf_bytes: bytes) -> list[dict[str, int | str]]:
        try:
            import fitz  # type: ignore[import-not-found]
            from rapidocr_onnxruntime import RapidOCR  # type: ignore[import-not-found]
        except ImportError as exc:
            raise ValueError(
                "OCR dependencies are not installed yet. Run pip install -r server/requirements.txt to enable scanned PDF support."
            ) from exc

        document = fitz.open(stream=pdf_bytes, filetype="pdf")
        engine = RapidOCR()
        pages: list[dict[str, int | str]] = []

        for index, page in enumerate(document, start=1):
            pixmap = page.get_pixmap(dpi=200, alpha=False)
            result, _ = engine(pixmap.tobytes("png"))
            if not result:
                continue

            lines = [item[1] for item in result if item and len(item) > 1 and item[1]]
            text = "\n".join(line.strip() for line in lines if str(line).strip()).strip()
            if text:
                pages.append({"page_number": index, "text": text})

        return pages
