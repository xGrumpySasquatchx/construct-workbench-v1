#!/usr/bin/env python3
"""Write the Antibody and Protein user guides as Word documents.

Writes to docs/ (repo) and public/docs/ (Vite → GitHub Pages) so downloads are
real .docx binaries, not a Pages 404 HTML page saved with a .docx name.
"""

import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs"
PUBLIC_OUT = ROOT / "public" / "docs"

CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>
"""

RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>
"""

DOC_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
</Relationships>
"""

STYLES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
      <w:sz w:val="22"/><w:szCs w:val="22"/>
    </w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr>
      <w:spacing w:after="160" w:line="276" w:lineRule="auto"/>
    </w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:spacing w:before="0" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="40"/><w:szCs w:val="40"/><w:color w:val="1F4E79"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle">
    <w:name w:val="Subtitle"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:after="280"/></w:pPr>
    <w:rPr><w:i/><w:color w:val="5B6770"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:uiPriority w:val="9"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="360" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/><w:color w:val="1F4E79"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:uiPriority w:val="9"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="240" w:after="40"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="2E75B6"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="ListBullet">
    <w:name w:val="List Bullet"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>
      <w:ind w:left="720" w:hanging="360"/><w:spacing w:after="60"/>
    </w:pPr>
  </w:style>
</w:styles>
"""

NUMBERING = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:nsid w:val="1A2B3C4D"/>
    <w:multiLevelType w:val="hybridMultilevel"/>
    <w:tmpl w:val="1A2B3C4D"/>
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="•"/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr>
      <w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>
"""

SETTINGS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:zoom w:percent="100"/>
  <w:defaultTabStop w:val="720"/>
  <w:compat>
    <w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>
  </w:compat>
</w:settings>
"""

FONT_TABLE = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:font w:name="Calibri">
    <w:panose1 w:val="020F0502020204030204"/>
    <w:charset w:val="00"/>
    <w:family w:val="swiss"/>
    <w:pitch w:val="variable"/>
  </w:font>
  <w:font w:name="Symbol">
    <w:panose1 w:val="05050102010706020507"/>
    <w:charset w:val="02"/>
    <w:family w:val="roman"/>
    <w:pitch w:val="variable"/>
  </w:font>
</w:fonts>
"""

APP_PROPS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Construct Workbench</Application>
  <AppVersion>1.0000</AppVersion>
</Properties>
"""


def core(title: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>{escape(title)}</dc:title>
  <dc:subject>Construct Workbench, version 1</dc:subject>
  <dc:creator>Construct Workbench</dc:creator>
  <cp:lastModifiedBy>Construct Workbench</cp:lastModifiedBy>
</cp:coreProperties>
"""


def paragraph(text: str, style: str | None = None, bullet: bool = False) -> str:
    props = []
    if style:
        props.append(f'<w:pStyle w:val="{style}"/>')
    if bullet:
        props.append('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')
    ppr = f"<w:pPr>{''.join(props)}</w:pPr>" if props else ""
    return f'<w:p>{ppr}<w:r><w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'


def document(blocks: list[tuple[str, str]]) -> str:
    body = []
    for kind, text in blocks:
        if kind == "title":
            body.append(paragraph(text, "Title"))
        elif kind == "sub":
            body.append(paragraph(text, "Subtitle"))
        elif kind == "h1":
            body.append(paragraph(text, "Heading1"))
        elif kind == "h2":
            body.append(paragraph(text, "Heading2"))
        elif kind == "li":
            body.append(paragraph(text, "ListBullet", bullet=True))
        else:
            body.append(paragraph(text))
    body.append(
        "<w:sectPr>"
        '<w:pgSz w:w="12240" w:h="15840"/>'
        '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="720" w:footer="720" w:gutter="0"/>'
        "</w:sectPr>"
    )
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f"<w:body>{''.join(body)}</w:body></w:document>"
    )


def _put(archive: zipfile.ZipFile, name: str, content: str) -> None:
    """Write UTF-8 XML bytes with a deterministic timestamp (Word-friendly ZIP)."""
    info = zipfile.ZipInfo(filename=name, date_time=(2026, 12, 9, 12, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 0  # MS-DOS / Windows
    archive.writestr(info, content.encode("utf-8"))


def write_docx(path: Path, title: str, blocks: list[tuple[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w") as archive:
        _put(archive, "[Content_Types].xml", CONTENT_TYPES)
        _put(archive, "_rels/.rels", RELS)
        _put(archive, "docProps/core.xml", core(title))
        _put(archive, "docProps/app.xml", APP_PROPS)
        _put(archive, "word/document.xml", document(blocks))
        _put(archive, "word/_rels/document.xml.rels", DOC_RELS)
        _put(archive, "word/styles.xml", STYLES)
        _put(archive, "word/numbering.xml", NUMBERING)
        _put(archive, "word/settings.xml", SETTINGS)
        _put(archive, "word/fontTable.xml", FONT_TABLE)
    raw = path.read_bytes()
    if raw[:2] != b"PK":
        raise RuntimeError(f"{path} is not a ZIP/DOCX package")
    with zipfile.ZipFile(path) as check:
        bad = check.testzip()
        if bad is not None:
            raise RuntimeError(f"{path} failed zip integrity on {bad}")
        required = {
            "[Content_Types].xml",
            "word/document.xml",
            "docProps/core.xml",
            "docProps/app.xml",
            "word/settings.xml",
        }
        missing = required - set(check.namelist())
        if missing:
            raise RuntimeError(f"{path} missing parts: {sorted(missing)}")


ANTIBODY: list[tuple[str, str]] = [
    ("title", "Antibody user guide"),
    ("sub", "Construct Workbench, version 1  ·  9 December 2026"),
    (
        "p",
        "Use Antibody when the molecule is an antibody panel: a registered panel from Luma, or a panel you design in the workbench. The path runs from the request, through the chain and the construct, to expression, a recipe report, and a GaaL assembly job.",
    ),
    (
        "p",
        "Protein, the other button at the top, is the path for a receptor, a scaffold, or an antigen. That path has its own guide.",
    ),
    ("h1", "The screen"),
    (
        "p",
        "Open Construct Workbench and press Antibody. The window has three columns. The left column is the list you are working from. The center is the step you selected. The right column stacks Viewer, Construct Map, and QC & Registration. Process Matrix & Time Estimator sits along the bottom in both Antibody and Protein.",
    ),
    ("li", "Drag the edge between columns to give one column more room. Double-click that edge to put the width back."),
    ("li", "Expand View hides the side columns so the center fills the window. Restore View brings them back."),
    ("li", "Each right panel has Pop out, Expand, and Contract — the same pattern as Process Matrix. Pop out opens that panel in its own window. Expand fills most of the right column (the other right panels fold to their headers). Contract steps it back toward the header and restores the siblings."),
    ("li", "Theme changes the colors."),
    (
        "p",
        "The workbench keeps your open panel, nucleotide choices, and expression plan in the browser you are using. Another browser, or cleared site data, starts from the registered catalog again.",
    ),
    ("h1", "The tabs"),
    ("p", "The tabs across the top are the antibody steps. The count under each name is where that step stands."),
    ("li", "Request opens a registered panel or a draft you started."),
    ("li", "Chain lists each designed protein and the nucleotide string you want to build."),
    ("li", "Variable regions and Mutations appear only while a new panel is still being designed."),
    ("li", "Construct is how many plasmids you will express with."),
    ("li", "Expression is the host, the codon table, and production scenario. You can request Transient, Stable, or both."),
    (
        "p",
        "A registered panel already carries its chains and mutations, so Variable regions and Mutations stay off the header. They return when you start a new panel that does not yet have molecules. The numbers on Construct and Expression shift by two while those tabs are present. The Expression page itself stays marked Level 5.",
    ),
    ("h1", "Request"),
    ("p", "The left column is Requests."),
    ("li", "New starts a draft."),
    ("li", "Search matches a request name or a panel UID."),
    ("li", "Drafts are panels you started here. Registered in Luma are panels already stored. The list leads with the newest. Search to reach an older panel."),
    ("li", "Working as chooses who is picking up work: C. Olsen, A. Chen, or M. Patel. Pick up on a registered panel assigns that panel to the person working now. Pause and Done stay with the person who holds it. A paused panel can be picked up again."),
    ("li", "The panel along the bottom is Process Matrix & Time Estimator. Work Assignment is the first tab. It lists the same panels under Picked up, Paused, and Completed. Process Matrix, Live Tracker, and Capacity use those assignments for load and the forecast. Expand grows the panel; Contract steps it back toward the header. Pop out opens the panel in its own window; Pop in returns it. While it is out, the main window keeps a placeholder with Focus and Pop in."),
    ("li", "Open a row to work on that panel. Delete a draft from its row when you no longer need it."),
    (
        "p",
        "Each panel, molecule, and chain has a UID. A grouped set of molecules is what receives the panel UID. Opening a registered panel reads the chains and mutations from the molecule in each well. You do not choose those again.",
    ),
    (
        "p",
        "Panel inference on Request shows Format, Chains, Stoichiometry, and host-fit cards for the open panel. There are no U1–U4 use-case buttons.",
    ),
    (
        "p",
        "A new request uses the design pad in the center. Place building blocks on the arms. Shape is the block and color is the sequence. A symmetric design calls for a homodimeric Fc. An asymmetric design calls for a heterodimer, with a knob on one heavy chain and a hole on the other. A Fab or crossed Fab asks which light chain to use: one light chain shared by both arms, or one light chain per arm.",
    ),
    ("h1", "Chain"),
    (
        "p",
        "Open Chain after the panel is open. Each well is its own molecule. Two wells can share a format and still carry different variable regions. That difference changes the construct count and the expression ratio, for example 1:1:1:1 or 2:2.",
    ),
    ("h2", "Preferred sequences"),
    (
        "p",
        "Preferred sequences lists every region, including regions that have only one translation. The full translation on a row is labeled Whole chain. The id under that label came from the panel well, so you can see which molecule and which chain it belongs to. A shared insert uses the panel id. A chain with more than one insert adds that insert’s label.",
    ),
    ("li", "Drag the vertical divider to widen the protein column and read the amino-acid sequence. Double-click the divider to reset it."),
    ("li", "Each codon category shows DNA. The count opens the registered nucleotide strings for that category."),
    ("li", "Check the category to use string 1. Check a later string, such as the 6th, to use that registration. The Preferred tag stays on the category."),
    ("li", "A box to the right of each ranking is green for the highest, yellow for a middle rank, and red for the lowest. The Used column is how many registered molecules already carry that translation."),
    ("li", "A universal light chain can carry more than one characterized translation. Check the string you want for that chain."),
    ("li", "Under a VH, VL, VHH, or scFv, the shorter loops are labeled CDR1, CDR2, and CDR3, and each has its own codon ranking. Check a CDR category, or open it and check a later string. That choice stays on the CDR and leaves the Whole chain translation as it is."),
    (
        "p",
        "Drag the horizontal bar between the sequences and the table underneath to give one or the other more room. Double-click that bar to reset it.",
    ),
    ("h1", "Variable regions and Mutations"),
    (
        "p",
        "Use these tabs only while you are designing a panel. Choose the variable regions and the mutations before the panel is treated as registered. When you open a panel that is already in Luma, those choices are already in each well, and the tabs are hidden.",
    ),
    ("h1", "Construct"),
    (
        "p",
        "Construct asks how many constructs to express with. The buttons are the ways to split that molecule’s chains across plasmids. A four-chain molecule can be one chain on each plasmid (1×1×1×1), two chains on each of two plasmids (2×2), or all four chains on one plasmid.",
    ),
    ("li", "The label on a button is that split. The note under the buttons says what the split means for the ratio."),
    ("li", "A plasmid that carries more than one chain needs a multi-gene backbone. Plasmids in inventory carry one chain."),
    ("li", "A chain that changes with the well, such as a variable region, is built once per well. A chain that is the same in every well is built once for the panel."),
    ("li", "When the panel has more than one well, each button shows how many constructs that choice produces across the panel."),
    (
        "p",
        "The left column also designates how those constructs are kept and checked. Color covers chromogenic screening, such as blue/white lacZα, GUS, XylE, chromoproteins, the carotenoid pathway, and yeast ade2 red/white. Fluorescence covers a GFP, sfGFP, or mCherry fusion, split GFP, FACS, FlAsH/ReAsH, and an IRES or 2A-linked fluorescent protein. DNA selection covers the genetic markers (bacterial antibiotics, mammalian antibiotics, auxotrophy, DHFR, glutamine synthetase, counterselection, and antibiotic-free systems) and the checks that confirm the plasmid (colony PCR, a diagnostic digest, Sanger sequencing, and full-plasmid sequencing). Color and fluorescence screen colonies that all grow. A marker selects. The DNA checks confirm and do not select. The catalog facet named Selection marker still filters plasmids by the antibiotic already on them.",
    ),
    ("h1", "Expression"),
    (
        "p",
        "Expression is marked Level 5. Choose the protein class first. That choice narrows the expression system, and the system fixes the vector elements and the codon table used to recode each insert.",
    ),
    ("h2", "1. Target protein class"),
    ("li", "Soluble, secreted."),
    ("li", "Soluble, intracellular."),
    ("li", "Membrane. A membrane protein is a poor fit for E. coli before any cassette is chosen."),
    ("h2", "2. Expression system"),
    (
        "p",
        "Choose E. coli, Yeast (Pichia or S. cerevisiae), Insect (baculovirus, Sf9), Mammalian (CHO or HEK293), or Cell-free. The highlighted column is the one that will be registered. Choosing a host sets its codon table. Mammalian offers a human table for HEK293 and a CHO table.",
    ),
    ("h2", "3. Production scenario"),
    (
        "p",
        "Production scenario is multi-select. A plain click selects one scenario. Shift-click adds or removes a scenario so Transient and Stable can both be requested. The Expression tab header shows the selection, for example Transient + Stable when both are on. The left rail’s Production scenario list uses the same click and shift-click rules.",
    ),
    ("li", "Transient is many constructs, a small to moderate amount of each, and a fast turnaround. The DNA stays episomal. Expression peaks and then declines, and every batch is a new transfection."),
    ("li", "Stable is few constructs, large scale, and a slow turnaround. The cassette is maintained in the host, and a sequence change after that point starts the line again."),
    (
        "p",
        "The page also describes a stable pool, which is selected but not cloned, and the handoff from transient material to stable material. Glycosylation, charge variants, and bispecific mispairing can shift between transient HEK material and stable CHO material, so check developability again at that point.",
    ),
    ("h2", "4. Codon optimization"),
    ("li", "Host codon adaptation recodes each insert toward the codons this host uses most often."),
    ("li", "Codon harmonization keeps the source organism’s rare-codon rhythm, mapped onto this host."),
    ("li", "Rare-codon replacement changes only codons that are rare in this host and leaves the rest of the insert as it is."),
    ("li", "Keep the current coding sequence leaves each insert as written. The host still sets the vector elements around it."),
    (
        "p",
        "The inserts at the bottom are the chains included on the construct step. If that list is empty, include a chain on Level 1. Its inserts are what this codon table recodes. Vector elements stay on the construct. The host sets the promoter, the translation start, the termination, the secretion signal, and the selection around the recoded insert.",
    ),
    ("h1", "The Viewer"),
    ("p", "The Viewer stays on the right through the antibody steps, above Construct Map. Its tabs are Info, Backbone, Text, and Saved."),
    (
        "li",
        "Send to a CRO sits at the bottom of the Viewer. Choose Twist, GenScript, Azenta/GENEWIZ, Thermo GeneArt, Sino Biological, ACROBiosystems, evitria, Biointron, WuXi Biologics PS, Abzena, Curia, Lonza, Samsung Biologics, AGC, or Fujifilm Diosynth. The outbound specification keeps your internal construct id and their order id, the chain sequences and roles, the format, the vector, the host and scale, the purification route, and where to ship it. Each requested analytic has an acceptance criterion. Expression and purification write the parsed CoA result back onto that analytic.",
    ),
    ("h2", "Info"),
    (
        "p",
        "Info shows the current selection and anything the panel asks you to check. When there is work to hand off, three actions sit at the bottom.",
    ),
    ("li", "Register constructs appears on the Construct tab after you choose how many constructs to express with and that choice produces constructs. It stays off Request, Chain, Variable regions, Mutations, and Expression. On Construct it stays disabled until a target class, a host, a codon table, a codon method, and at least one production scenario are all set. Hover the button to see what is still missing. Registering stores one EXP record per selected scenario. Registering the same constructs with the same scenarios again leaves the button on Registered."),
    ("li", "Copy build list puts a plain-text summary on the clipboard."),
    ("li", "Publish protein Report downloads a PDF recipe for the panel. The file name starts with protein-recipe and the panel id."),
    (
        "p",
        "Each registration is numbered EXP-001, EXP-002, and so on. Antibody registrations are kept apart from Protein registrations, so each mode numbers its own list.",
    ),
    ("h2", "Backbone and Saved"),
    (
        "p",
        "Backbone lists destination backbones for the constructs in play. Rule one out with the × on its chip, or restore it from Ruled out on Info. Saved keeps backbone presets you want to reuse.",
    ),
    ("h2", "Text and GaaL"),
    (
        "p",
        "Text is the handoff to assembly. It counts the builds, the variable regions, and the assemblies those parts become.",
    ),
    ("li", "Copy GaaL job copies the assembly as JSON. The library is GaaL and the job is a golden-gate assembly."),
    ("li", "Copy as CSV copies the same rows for a spreadsheet. The columns are build, slot, domain, part, backbone, enzyme, overhangs, product, and selection."),
    (
        "p",
        "The button reads Copied for a moment. Point the job at your Geneious Prime library to run the builds. The copied text is the assembly spec. The Geneious sequence viewer itself runs inside Geneious Prime.",
    ),
    ("h1", "Construct Map"),
    (
        "p",
        "Construct Map sits under the Viewer. Each construct opens in Sequence or Map. Sequence is a Geneious Prime–style view: colored bases, a ruler, directed annotation arrows on Insert and Backbone tracks, and an Annotations and Tracks panel that turns tracks and types on or off. Map draws a Geneious-style circular or linear schematic. When nothing is selected yet, seeded demo constructs keep the panel filled. Circular is available when a backbone is present; otherwise the map stays linear.",
    ),
    ("li", "Pop out opens Construct Map in its own window. Expand fills most of the right column (Viewer and QC fold to headers); Contract steps it back, then folds it to the header."),
    ("h1", "QC & Registration"),
    (
        "p",
        "QC & Registration sits under Construct Map on the right. It lists pass, fail, warn, and info checks for the current build, using seeded demo checks until constructs are on the bench. Register constructs is also available here, matching the Viewer.",
    ),
    ("li", "Copy QC report puts the check list on the clipboard."),
    ("li", "Pop out, Expand, and Contract work the same way as on Construct Map."),
    ("h1", "A short path"),
    ("li", "Press Antibody."),
    ("li", "Open a registered panel, or press New and design the molecule."),
    ("li", "On Chain, check the nucleotide string for each region."),
    ("li", "On Construct, choose how many constructs to express with, then register them from the Viewer or QC & Registration."),
    ("li", "On Expression, set the class, the host, Transient and/or Stable, and the codon method."),
    ("li", "Use Construct Map Sequence to inspect annotations and tracks, and the Viewer to publish the recipe or copy the GaaL job."),
]

PROTEIN: list[tuple[str, str]] = [
    ("title", "Protein user guide"),
    ("sub", "Construct Workbench, version 1  ·  9 December 2026"),
    (
        "p",
        "Use Protein when the molecule is a receptor, a scaffold, or an antigen, rather than an antibody panel. You bring in a sequence, inspect it, place it on a cloning panel, choose the construct scheme, and set the expression strategy. Viewer, Construct Map, and QC & Registration sit on the right; the Viewer publishes a recipe and keeps Send to a CRO.",
    ),
    (
        "p",
        "Antibody, the other button at the top, is the path for a Luma antibody panel. That path has its own guide. The two modes keep their drafts and their expression registrations separate.",
    ),
    ("h1", "The screen"),
    (
        "p",
        "Open Construct Workbench and press Protein. The window has three columns. The left column is the protein list or the cloning panel, depending on the tab. The center is the step you selected. The right column stacks Viewer, Construct Map, and QC & Registration. Process Matrix & Time Estimator sits along the bottom, the same dock Antibody uses.",
    ),
    ("li", "Drag the edge between columns to give one column more room. Double-click that edge to put the width back."),
    ("li", "Expand View hides the side columns so the center fills the window. Restore View brings them back."),
    ("li", "Each right panel has Pop out, Expand, and Contract — the same pattern as Process Matrix and Antibody. Expand fills most of the right column; Contract steps it back toward the header."),
    ("li", "Theme changes the colors."),
    (
        "p",
        "The workbench keeps your drafts, the cloning panel, the construct scheme, and the expression plan in the browser you are using. Another browser, or cleared site data, starts from the registered catalog again.",
    ),
    ("h1", "The tabs"),
    ("p", "Three tabs run across the top. The count under each name is where that step stands."),
    ("li", "Protein is the draft count, such as 1 draft."),
    ("li", "1 Construct shows how many proteins are on the cloning panel and their ratio, such as 1 · 1. It reads choose until a protein is on the panel."),
    ("li", "2 Expression shows the production scenario and the host, and the number of expression registrations once you have stored one. It reads choose until a scenario or a host is set. The scenario can be Transient, Stable, or both."),
    (
        "p",
        "A protein sequence already carries its chain and its annotations, so this path does not add variable-region or mutation tabs. Those belong to an antibody panel that is still being designed.",
    ),
    ("h1", "Find or start a protein"),
    ("p", "The left column on the Protein tab is Proteins. New starts a draft. Search matches a name, an id, an accession, or a stored sequence. Singular and plural both match, so Affibody finds Affibodies."),
    ("p", "The list is grouped."),
    ("li", "Drafts are proteins you started or brought in. A new draft is numbered PRT-R001, PRT-R002, and so on. That id stays with the protein when you build from it."),
    ("li", "Receptors. TCR is PRT-001, a T-cell receptor registered as its own protein."),
    ("li", "Human-derived scaffolds: Anticalins, DARPins, Affilin, Adnectins / Monobodies, Avimers, and Kunitz domains."),
    ("li", "Non-human-derived scaffolds: Affibodies and Nanofitins."),
    ("li", "Other engineered scaffolds: Fynomers, Knottins, and β-Hairpin mimetics."),
    (
        "p",
        "Open a registered scaffold to read its card. The UniProt label sits on the accession, and that accession is a link to the entry on UniProt. When Reactome has a reference entity for that protein, a Reactome label sits on that accession and the link opens the entry on Reactome. The same card adds a row when the protein is in Open Targets, Ensembl, the Therapeutic Target Database, or PDB. Each id links to that database. When the card has a sequence, the sequence viewer replaces a plain sequence and a feature list. It draws the amino acids, the reverse translation, and the annotations that arrived with the entry. Zoom, wrap, and the annotation tracks work on the card. Editing the sequence, choosing a translation, and adding the protein to the cloning panel stay on the draft you start from the card. Start a new protein from this copies that scaffold into a draft you can edit. On the draft, set the class, the therapeutic area, and a note. The therapeutic areas are targeted drug delivery, and receptor antagonism or ligand neutralization.",
    ),
    ("h1", "Search"),
    ("p", "On a new draft, search before you clone. Two sources and two ways to search:"),
    ("li", "Internal, by name, matches registered receptors and scaffolds, and proteins already brought in."),
    ("li", "Internal, by sequence, matches a sequence already stored on a draft. A fragment of at least eight residues is enough for that search."),
    ("li", "UniProt, by name, gene, or accession, brings the accession, the sequence, and the metadata from UniProt. Reviewed entries only limits the search to reviewed records."),
    ("li", "UniProt, by sequence, matches the full sequence. A fragment is found among proteins already stored here, not as a partial UniProt search."),
    (
        "p",
        "One UniProt hit is copied onto the draft when you click Search, and its accession and metadata appear under the draft fields. The sequence viewer draws the amino acids and the annotations in place of a sequence row and a feature list. The UniProt label sits on the accession, and that accession opens the UniProt entry. When Reactome has a reference entity, the Reactome label sits on that accession and opens the Reactome entry. Open Targets, Ensembl, the Therapeutic Target Database, and PDB are additional rows when those databases have an id, and each id opens that database. A search result lists those accessions the same way, beside the row that copies the hit. When several hits are listed, select the one to copy. Insulin, for example, arrives as UniProt accession P01308, entry INS_HUMAN, gene INS, organism Homo sapiens, and the sequence viewer draws its amino acids together with the features UniProt records for that entry. On the construct step, a panel protein uses the same UniProt and Reactome labels. Delete the draft from the left column when you no longer need it.",
    ),
    ("h1", "Read the sequence"),
    (
        "p",
        "Once the draft has a sequence, the center shows the sequence viewer in place of a sequence row and a feature list. This is the workbench view of the protein. The Geneious plugin viewer itself runs inside Geneious Prime. A registered card uses the same viewer for its sequence and annotations. Editing, the preferred translation, and the cloning panel are on the draft.",
    ),
    ("li", "Zoom out and Zoom in change the residue size. At a high zoom, amino acids are shown as three-letter codes when you are not editing."),
    ("li", "Amino acids and Reverse translation turn those rows on or off. The DNA row is the reverse translation of the preferred codon category, or of the registered string you checked."),
    ("li", "Annotations and Tracks sits to the right of the sequence. Show annotations turns every bar on or off. Every feature type on the UniProt entry is listed, with its feature-table code and its name, such as COMPBIAS · Compositional bias, CONFLICT · Sequence conflict, MOD_RES · Modified residue, REGION · Region, and ZN_FING · Zinc finger. Unchecking a type hides it and leaves the annotations on the sequence. Previous and Next move along the annotations of that type. Highlight name or note marks matching annotations on the sequence. The list under the sequence has one checkbox per annotation. On a registered card that list starts open. On a draft it starts collapsed, and each annotation has a Remove button. Open Annotations when you need to hide or remove one."),
    ("li", "A map above the residues draws every annotation across the whole sequence, fitted to the panel. Each type uses the Geneious color for that feature: chain is green, a domain is salmon, a helix is magenta, a strand is gold, and a type Geneious does not preset takes the same hashed color Geneious would assign. Linear keeps the residues on one scrolling row, so click a bar in the map to bring that part of the sequence into view. Wrap fits each row to the width of the viewer and numbers the first residue of each row."),
    ("li", "Edit sequence lets you change the amino acids. Done editing returns to the residue view."),
    ("li", "Add an annotation with a type, a name, and a start and end. Click a bar to move the cursor to that span."),
    (
        "p",
        "A UniProt import includes the chain plus every feature on that entry: signal, transit and propeptide, chain and peptide, domains and repeats, sites, disulfide bonds and other links, modifications, variants and conflicts, mutagenesis, secondary structure, sequence uncertainty, and non-adjacent residues. A natural variant is named by its substitution, such as R to C, with the UniProt description kept as the note. A search you saved before features were imported shows the chain bar until you search that entry again.",
    ),
    ("h1", "Preferred translation and the cloning panel"),
    (
        "p",
        "Under the sequence, Preferred translation lists the codon categories already characterized for the protein, such as CHO high-frequency, Human harmonized, and Germline nucleotides. Check a category to use its first registered string. Open the category and check a later string to use that registration. The Preferred tag stays on the category.",
    ),
    ("p", "Then say how this protein enters cloning."),
    ("li", "Cloning role. Stoichiometry is several chains in a fixed ratio, as with a TCR. Scaffold is a scaffold to build from. Antigen is a protein to make for an assay."),
    ("li", "Parts in the mix is that protein’s share. A scaffold or an antigen is usually one part."),
    ("li", "Add to cloning panel places it on the construct step. Remove from cloning panel takes it off. Only a protein that has a sequence can join the panel."),
    (
        "p",
        "The Protein tab then notes how many proteins are on the construct tab, the ratio, and the scheme. Expression itself is chosen on the Expression tab.",
    ),
    ("h1", "Construct"),
    (
        "p",
        "Open 1 Construct. The left column lists the proteins on the panel, then the same Color, Fluorescence, and DNA selection choices used for an antibody construct. Select a protein to return to the Protein tab on that draft. The center is Level 1.",
    ),
    ("li", "One co-transfection puts every protein in one transfection mix. Parts are each protein’s share, and the ratio joins those parts, such as 1:2."),
    ("li", "One plasmid per protein gives each protein its own transfection. Parts still record the planned mix."),
    ("li", "Edit Parts beside a protein to change its share. The ratio on the tab updates."),
    (
        "p",
        "No destination backbone is registered for a protein panel. The screen says so. The GaaL job names each protein and carries its reverse translation. It does not invent a plasmid id, an enzyme, or overhangs.",
    ),
    ("h1", "Expression"),
    (
        "p",
        "Open 2 Expression. The page is marked Level 2. The choices are the same kind of host bench used for an antibody, applied to the proteins on the cloning panel.",
    ),
    ("p", "The left column on Expression mirrors Antibody request pick-up for stored protein registrations."),
    ("li", "Working as chooses who is picking up work: C. Olsen, A. Chen, or M. Patel."),
    ("li", "Registered lists each EXP registration. Pick up assigns that registration to the person working now. Pause and Done stay with the person who holds it. A paused registration can be picked up again. The shared work queue also includes Antibody request panels, so Process Matrix & Time Estimator shows both kinds of work."),
    ("li", "The panel along the bottom is Process Matrix & Time Estimator, the same dock Antibody uses. Work Assignment is the first tab. It lists picked-up, paused, and completed work. Process Matrix, Live Tracker, and Capacity use those assignments for load and the forecast. Expand grows the panel; Contract steps it back toward the header. Pop out opens the panel in its own window; Pop in returns it. While it is out, the main window keeps a placeholder with Focus and Pop in."),
    ("h2", "1. Target protein class"),
    ("li", "Soluble, secreted."),
    ("li", "Soluble, intracellular."),
    ("li", "Membrane. A membrane protein is a poor fit for E. coli before any cassette is chosen."),
    ("h2", "2. Expression system"),
    (
        "p",
        "Choose E. coli, Yeast (Pichia or S. cerevisiae), Insect (baculovirus, Sf9), Mammalian (CHO or HEK293), or Cell-free. The highlighted column is the one that will be registered. Choosing a host updates the codon table. Mammalian offers a human table for HEK293 and a CHO table.",
    ),
    ("h2", "3. Production scenario"),
    (
        "p",
        "Production scenario is multi-select, matching Antibody. A plain click selects one scenario. Shift-click adds or removes a scenario so Transient and Stable can both be requested. The Expression tab header shows the selection, for example Transient + Stable when both are on. The left rail’s Production scenario list uses the same click and shift-click rules.",
    ),
    ("li", "Transient is many constructs, a small to moderate amount of each, and a fast turnaround."),
    ("li", "Stable is few constructs, large scale, and a slow turnaround."),
    (
        "p",
        "The figures on the page for volume and titer are the mammalian antibody figures for HEK293 and CHO. Read them as the scale of those scenarios. A stable pool is selected but not cloned and sits between a transient run and a clonal line.",
    ),
    ("h2", "4. Codon optimization"),
    ("li", "Host codon adaptation recodes each insert toward the codons this host uses most often."),
    ("li", "Codon harmonization keeps the source organism’s rare-codon rhythm, mapped onto this host."),
    ("li", "Rare-codon replacement changes only codons that are rare in this host."),
    ("li", "Keep the current coding sequence leaves the insert as written. The host still sets the vector elements around it."),
    (
        "p",
        "Inserts this choice applies to lists each protein on the panel, the translation you chose, the cloning role, and the host the insert is optimized for. If the panel is empty, the page asks you to add a protein. Its sequence is what this codon table recodes. Vector elements stay on the construct. The host sets the promoter, the translation start, the termination, the secretion signal, and the selection around the recoded insert.",
    ),
    ("h1", "The Viewer"),
    (
        "p",
        "The Viewer is on the right on all three protein tabs, above Construct Map. Its tabs are Info and Text. Send to a CRO at the bottom uses the same vendor list and outbound specification as the antibody Viewer, including the acceptance criterion and the CoA result on each analytic.",
    ),
    ("h2", "Info"),
    ("p", "Info summarizes the cloning panel: how many proteins, the ratio, the scheme, and each protein’s id, role, and parts. It also states that no destination backbone is registered, and it lists the expression lines you have set, including any EXP registration."),
    ("li", "Register constructs appears on the Construct tab once a protein is on the cloning panel. It stays off the Protein and Expression tabs. On Construct it stays disabled until a target class, an expression system, a codon table, a codon strategy, and at least one production scenario are all set. Hover the button to see what is still missing. Registering stores one EXP record per selected scenario. The same proteins with the same scenarios stay Registered and are not stored twice."),
    ("li", "Copy build list puts a plain-text summary of the panel, the scheme, and the expression lines on the clipboard."),
    ("li", "Publish protein Report downloads a PDF named protein-recipe, followed by the panel id. The report is titled Protein Recipe Report. It lists the scheme, the ratio, each protein’s id, name, accession, role, parts, and translation, the backbone note, and the expression lines."),
    (
        "p",
        "A registration is numbered EXP-001, EXP-002, and so on, on the protein list only. An antibody registration with the same number is a different record. The Expression tab count includes how many protein registrations you have stored. Changing the panel or the expression choice lets you register again.",
    ),
    ("h2", "Text and GaaL"),
    ("p", "Text counts the GaaL assemblies and the protein inserts."),
    ("li", "One co-transfection copies one job. The product joins the protein ids with a plus sign."),
    ("li", "One plasmid per protein copies one job per protein."),
    ("li", "Copy GaaL job copies that JSON. The library is GaaL and the job is golden_gate_assembly."),
    ("li", "Copy as CSV copies the same rows. The columns match the antibody handoff: build, slot, domain, part, backbone, enzyme, overhang_5, overhang_3, product, and selection."),
    (
        "p",
        "Each insert’s part is the reverse-translated DNA for the translation you checked. The domain is the cloning role. Visible annotation names are included. Hidden annotations are left out. Backbone, enzyme, overhangs, and selection stay empty until a destination plasmid is registered. Point the job at your Geneious Prime library to run the builds.",
    ),
    ("h1", "Construct Map"),
    (
        "p",
        "Construct Map sits under the Viewer. Sequence is a Geneious-style amino-acid view with annotation tracks and an Annotations and Tracks panel. Map draws a linear schematic for each protein on the cloning panel, or for the open draft. When nothing is open yet, it shows a seeded demo receptor.",
    ),
    ("li", "Pop out, Expand, and Contract match the antibody right panels."),
    ("h1", "QC & Registration"),
    (
        "p",
        "QC & Registration lists checks for the cloning panel and expression plan. Seeded demo checks appear until a protein is on the panel. Register constructs is also available here, matching the Viewer.",
    ),
    ("li", "Copy QC report puts the check list on the clipboard."),
    ("h1", "A short path"),
    ("li", "Press Protein, then New."),
    ("li", "Search UniProt or the proteins already stored here, and select the hit."),
    ("li", "Read the sequence. Check the preferred translation. Set the cloning role and the parts, then add it to the cloning panel."),
    ("li", "On Construct, choose one co-transfection or one plasmid per protein, then register the constructs from the Viewer or QC & Registration."),
    ("li", "On Expression, set the class, the host, Transient and/or Stable, and the codon method."),
    ("li", "Use Construct Map Sequence to inspect annotations, and the Viewer to publish the recipe or copy the GaaL job."),
]


def normalize_with_libreoffice(path: Path) -> bool:
    """Round-trip through LibreOffice when available so Microsoft Word opens reliably."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        return False
    with tempfile.TemporaryDirectory(prefix="cw-docx-") as tmp:
        tmp_dir = Path(tmp)
        subprocess.run(
            [soffice, "--headless", "--convert-to", "docx", "--outdir", str(tmp_dir), str(path)],
            check=True,
            capture_output=True,
            text=True,
        )
        converted = tmp_dir / path.name
        if not converted.is_file() or converted.read_bytes()[:2] != b"PK":
            raise RuntimeError(f"LibreOffice did not produce a valid docx for {path.name}")
        shutil.copy2(converted, path)
    return True


def publish(path: Path) -> None:
    PUBLIC_OUT.mkdir(parents=True, exist_ok=True)
    public_path = PUBLIC_OUT / path.name
    shutil.copy2(path, public_path)
    print(f"wrote {path}")
    print(f"wrote {public_path}")


def main() -> None:
    antibody = OUT / "Antibody-user.docx"
    protein = OUT / "Protein-user.docx"
    write_docx(antibody, "Antibody user guide", ANTIBODY)
    write_docx(protein, "Protein user guide", PROTEIN)
    for path in (antibody, protein):
        if normalize_with_libreoffice(path):
            print(f"normalized {path} with LibreOffice")
        else:
            print(f"skipped LibreOffice normalize for {path.name} (soffice not found)")
        # Re-check after optional normalize.
        if path.read_bytes()[:2] != b"PK":
            raise RuntimeError(f"{path} is not a ZIP/DOCX package after write")
        with zipfile.ZipFile(path) as check:
            bad = check.testzip()
            if bad is not None:
                raise RuntimeError(f"{path} failed zip integrity on {bad}")
        publish(path)


if __name__ == "__main__":
    main()
