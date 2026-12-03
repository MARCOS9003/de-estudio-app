"""Extrae las preguntas y su clave tipográfica de los siete PDF del temario."""

import json
import re
from collections import Counter
from pathlib import Path

import pymupdf as fitz


ROOT = Path(__file__).resolve().parents[1]
PDF_DIR = ROOT / "data" / "pdfs"
JSON_PATH = ROOT / "public" / "data" / "questions.json"
REPORT_PATH = ROOT / "scripts" / "parse_report.md"
EXPECTED_TOTAL = 400
TOPIC_TITLES = {
    1: "Funcionamiento de las armas",
    2: "Categoría de las armas según el vigente Reglamento de Armas",
    3: "Circulación, revista y transferencias de armas",
    4: "Documentación para la tenencia y uso de armas",
    5: "Régimen sancionador",
    6: "Reparación, prueba y depósito de armas",
    7: "Armas de colección",
}

# En estos PDF la numeración y los epígrafes se sitúan a la izquierda.
BODY_START_X = 80
QUESTION_START = re.compile(r"^\s*(\d+)\s*\.\s*(?:[-–]\s*)?")
OPTION_START = re.compile(r"^\s*([ABC])\s*[).:\-]+\s*", re.IGNORECASE)


def clean_text(text):
    return " ".join(text.split())


def has_bold_text(spans, start=0):
    """Comprueba la negrita del texto a partir de un índice de la línea."""
    for span in spans:
        text = span["text"]
        bold = span["flags"] & fitz.TEXT_FONT_BOLD or "bold" in span["font"].casefold()
        if bold and any(char.isalnum() for char in text[start:]):
            return True
        start = max(0, start - len(text))
    return False


def text_lines(document):
    for page in document:
        for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]:
            for line in block.get("lines", []):
                spans = line["spans"]
                text = "".join(span["text"] for span in spans)
                if text.strip():
                    yield page.number + 1, line["bbox"][0], text, spans


def finish_question(question, page, bold_keys, questions, alerts):
    question_id = question["id"]
    keys = [option["key"] for option in question["options"]]
    if keys != ["a", "b", "c"]:
        raise ValueError(f"{question_id} (p. {page}): se esperaban a, b y c, se obtuvo {keys}")
    if not question["question"] or any(not option["text"] for option in question["options"]):
        raise ValueError(f"{question_id} (p. {page}): enunciado u opción sin texto")

    marked = [key for key in keys if key in bold_keys]
    question["correct_key"] = marked[0] if len(marked) == 1 else None
    if len(marked) != 1:
        alerts.append((question_id, page, marked))
    questions.append(question)


def parse_topic(path, topic, title):
    questions = []
    alerts = []
    question = None
    with fitz.open(path) as document:
        for page, x, text, spans in text_lines(document):
            number = QUESTION_START.match(text) if x < BODY_START_X else None
            option = OPTION_START.match(text) if x >= BODY_START_X else None
            heading = x < BODY_START_X or (
                not option and text.isupper() and has_bold_text(spans)
            )
            if number or heading:
                if question is not None:
                    finish_question(question, question_page, bold_keys, questions, alerts)
                    question = None
                if number:
                    question_number = int(number[1])
                    if question_number != len(questions) + 1:
                        raise ValueError(
                            f"{path.name} (p. {page}): numeración inesperada ({question_number})"
                        )
                    question = {
                        "id": f"T{topic}-{question_number:03d}",
                        "topic": topic,
                        "topic_title": title,
                        "question": clean_text(text[number.end():]),
                        "options": [],
                    }
                    question_page = page
                    bold_keys = set()
            elif question is None:
                if option:
                    raise ValueError(f"{path.name} (p. {page}): opción sin pregunta")
            elif option:
                key = option[1].lower()
                question["options"].append({"key": key, "text": clean_text(text[option.end():])})
                if has_bold_text(spans, option.end()):
                    bold_keys.add(key)
            elif question["options"]:
                last_option = question["options"][-1]
                last_option["text"] = clean_text(f"{last_option['text']} {text}")
                if has_bold_text(spans):
                    bold_keys.add(last_option["key"])
            else:
                question["question"] = clean_text(f"{question['question']} {text}")

        if question is not None:
            finish_question(question, question_page, bold_keys, questions, alerts)
    if not questions:
        raise ValueError(f"{path.name}: no se encontró ninguna pregunta")
    return questions, alerts


def write_report(questions, alerts):
    counts = Counter(question["topic"] for question in questions)
    without_bold = sum(not keys for _, _, keys in alerts)
    lines = [
        "# Informe de extracción",
        "",
        f"Se extrajeron **{len(questions)} preguntas** de 7 PDF.",
        "",
        *(
            f"- Tema {topic}. {title} — **{counts[topic]}** preguntas."
            for topic, title in TOPIC_TITLES.items()
        ),
    ]
    if len(questions) != EXPECTED_TOTAL:
        lines += [
            "",
            f"**Aviso.** El total difiere de las {EXPECTED_TOTAL} preguntas previstas. "
            "El JSON conserva todas las preguntas numeradas en los PDF.",
        ]
    lines += [
        "",
        "## Opciones en negrita",
        "",
        f"- Preguntas sin opciones en negrita — **{without_bold}**.",
        f"- Preguntas con más de una opción en negrita — **{len(alerts) - without_bold}**.",
        "",
        "La detección usa las letras y cifras del texto de cada opción, incluidas las "
        "líneas de continuación. El estilo del marcador a, b o c queda fuera del recuento.",
    ]
    if alerts:
        lines += ["", "Las preguntas que requieren revisión tienen `correct_key` a `null`.", ""]
        for question_id, page, keys in alerts:
            detail = ", ".join(keys) or "ninguna"
            lines.append(f"- `{question_id}` (p. {page}) — {len(keys)} opciones en negrita ({detail}).")
    REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    questions = []
    alerts = []
    for topic, title in TOPIC_TITLES.items():
        topic_questions, topic_alerts = parse_topic(PDF_DIR / f"tema{topic}r_es.pdf", topic, title)
        questions.extend(topic_questions)
        alerts.extend(topic_alerts)

    JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    JSON_PATH.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_report(questions, alerts)
    print(f"{len(questions)} preguntas extraídas. {len(alerts)} avisos de negrita.")


if __name__ == "__main__":
    main()
