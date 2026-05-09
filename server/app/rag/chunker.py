from dataclasses import dataclass


@dataclass
class TextChunk:
    content: str
    index: int
    page_number: int | None = None


class DocumentChunker:
    def split(self, text: str, chunk_size: int = 900, overlap: int = 150) -> list[TextChunk]:
        chunks: list[TextChunk] = []
        start = 0
        index = 0

        while start < len(text):
            end = min(len(text), start + chunk_size)
            chunks.append(TextChunk(content=text[start:end], index=index))
            index += 1
            if end == len(text):
                break
            start = max(0, end - overlap)

        return chunks

    def split_pages(
        self,
        pages: list[dict[str, int | str]],
        chunk_size: int = 900,
        overlap: int = 150,
    ) -> list[TextChunk]:
        all_chunks: list[TextChunk] = []
        next_index = 0

        for page in pages:
            page_chunks = self.split(str(page["text"]), chunk_size=chunk_size, overlap=overlap)
            for chunk in page_chunks:
                all_chunks.append(
                    TextChunk(
                        content=chunk.content,
                        index=next_index,
                        page_number=int(page["page_number"]),
                    )
                )
                next_index += 1

        return all_chunks
