"""Reproducible builder for the low-code version (Microsoft Excel workbook, no macros / VBA).

All feature rules live in ordinary spreadsheet formulas, drop-down lists and conditional formatting.
The script only makes the .xlsx reproducible; the same workbook can be made by hand in Excel.

  python3 build_workbook.py            -> library_reservation_lowcode.xlsx  (empty, ready to use)
  python3 build_workbook.py --testrun  -> library_reservation_testrun.xlsx  (TC01-TC16 pre-entered + TestResults sheet)
"""
import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Font, PatternFill, Protection
from openpyxl.worksheet.datavalidation import DataValidation

HERE = Path(__file__).resolve().parent
SUITE = json.loads((HERE.parent / "app" / "tests" / "test-cases.json").read_text())
ROWS = 150
TESTRUN = "--testrun" in sys.argv
LAST = ROWS + 1

HEAD_FONT = Font(bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="0F766E")   # teal, library theme
INPUT_FILL = PatternFill("solid", fgColor="FEF3C7")
CALC_FILL = PatternFill("solid", fgColor="F1F5F9")

MESSAGES = [
    ("OK", "Reserved!"),
    ("E_NAME", 'Name must be 2–40 characters without digits or the symbols < > ".'),
    ("E_EMAIL", "Use your campus email ending in @uni.example.edu."),
    ("E_BOOK", "Unknown book ID. Pick a book from the catalogue."),
    ("E_DAYS", "Pickup period must be a whole number of days from 1 to 7."),
    ("E_DUP", "You have already reserved this book."),
    ("E_LIMIT", "You already hold 2 reservations – the maximum per student."),
    ("E_NONE", "No copies of this book are available right now."),
]

wb = Workbook()

# ---- Books (catalogue + settings) --------------------------------------------------------------
bk = wb.active
bk.title = "Books"
bk.append(["Book ID", "Title", "Copies", "Reserved", "Copies left", "", "Max reservations per student"])
for i, b in enumerate(SUITE["seedBooks"], start=2):
    bk.append([b["id"], b["title"], b["copies"],
               f'=COUNTIFS(Reservations!$H$2:$H${LAST},A{i},Reservations!$R$2:$R${LAST},"RESERVED")',
               f"=C{i}-D{i}"])
bk["G2"] = SUITE["maxPerStudent"]
MAXREF = "Books!$G$2"

# ---- Messages ----------------------------------------------------------------------------------
ms = wb.create_sheet("Messages")
ms.append(["Code", "Message"])
for m in MESSAGES:
    ms.append(list(m))

# ---- Reservations (the "form" + all rules) -----------------------------------------------------
rs = wb.create_sheet("Reservations", 0)
rs.append(["Submit (Y)", "Full name", "Campus email", "Book ID", "Pickup days",
           "Name (clean)", "Email (clean)", "Book (clean)", "Days (text)",
           "Name OK", "Email OK", "Book OK", "Days OK",
           "Copies", "Taken before", "Mine before", "Duplicate",
           "Status", "Code", "Copies left", "Message"])

BAD_NAME = ",".join(f'"{c}"' for c in "0123456789<>") + ',""""'
DIGITS = ",".join(f'"{c}"' for c in "0123456789")
for r in range(2, LAST + 1):
    p = r - 1  # aggregate only rows ABOVE: submission order, no circular references
    f = {
        "F": f"=TRIM(B{r})",
        "G": f"=LOWER(TRIM(C{r}))",
        "H": f"=UPPER(TRIM(D{r}))",
        "I": f'=TRIM(E{r}&"")',
        "J": f"=AND(LEN(F{r})>=2,LEN(F{r})<=40,SUMPRODUCT(--ISNUMBER(FIND({{{BAD_NAME}}},F{r})))=0)",
        "K": (f'=AND(LEN(G{r})>16,LEN(G{r})<=60,ISERROR(FIND(" ",G{r})),'
              f'LEN(G{r})-LEN(SUBSTITUTE(G{r},"@",""))=1,RIGHT(G{r},16)="@uni.example.edu")'),
        "L": f'=AND(H{r}<>"",SUMPRODUCT(--EXACT(Books!$A$2:$A$50,H{r}))>0)',
        "M": (f'=IFERROR(AND(LEN(I{r})>=1,'
              f'SUMPRODUCT(LEN(I{r})-LEN(SUBSTITUTE(I{r},{{{DIGITS}}},"")))=LEN(I{r}),'
              f'VALUE(I{r})>=1,VALUE(I{r})<=7),FALSE)'),
        "N": f"=IFERROR(INDEX(Books!$C$2:$C$50,MATCH(H{r},Books!$A$2:$A$50,0)),0)",
        "O": f'=SUMPRODUCT(($R$1:R{p}="RESERVED")*($H$1:H{p}=H{r}))',
        "P": f'=SUMPRODUCT(($R$1:R{p}="RESERVED")*($G$1:G{p}=G{r}))',
        "Q": f'=SUMPRODUCT(($R$1:R{p}="RESERVED")*($G$1:G{p}=G{r})*($H$1:H{p}=H{r}))>0',
        "R": f'=IF(A{r}<>"Y","",IF(S{r}="OK","RESERVED","REJECTED"))',
        "S": (f'=IF(A{r}<>"Y","",IF(NOT(J{r}),"E_NAME",IF(NOT(K{r}),"E_EMAIL",IF(NOT(L{r}),"E_BOOK",'
              f'IF(NOT(M{r}),"E_DAYS",IF(Q{r},"E_DUP",IF(P{r}>={MAXREF},"E_LIMIT",IF(O{r}>=N{r},"E_NONE","OK"))))))))'),
        "T": f'=IF(S{r}="OK",N{r}-O{r}-1,"")',
        "U": (f'=IF(S{r}="","",IF(S{r}="OK","Reserved! Copies left: "&T{r}&". Pick up within "&VALUE(I{r})&" days.",'
              f"VLOOKUP(S{r},Messages!$A$2:$B$9,2,FALSE)))"),
    }
    for col, formula in f.items():
        rs[f"{col}{r}"] = formula
        rs[f"{col}{r}"].fill = CALC_FILL
    for col in "ABCDE":
        rs[f"{col}{r}"].fill = INPUT_FILL
        rs[f"{col}{r}"].protection = Protection(locked=False)

if TESTRUN:
    for r, c in enumerate(SUITE["cases"], start=2):
        rs[f"A{r}"] = "Y"
        rs[f"B{r}"] = c["name"] or None
        rs[f"C{r}"] = c["email"] or None
        rs[f"D{r}"] = c["bookId"] or None
        d = c["days"]
        rs[f"E{r}"] = (float(d) if "." in d else int(d)) if d.replace(".", "", 1).isdigit() else (d or None)

# Drop-downs: Submit = "Y"; Book ID from catalogue (warning style so an unknown ID can still be tested);
# Pickup days 1..7 (warning style, the formula rule is the real check).
dv_y = DataValidation(type="list", formula1='"Y"', allow_blank=True)
dv_book = DataValidation(type="list", formula1="=Books!$A$2:$A$50", allow_blank=True, errorStyle="warning",
                         error="Unknown book ID – the row will be rejected.")
dv_days = DataValidation(type="whole", operator="between", formula1="1", formula2="7", allow_blank=True,
                         errorStyle="warning", error="Pickup days must be 1–7 – the row will be rejected.")
for dv, rng in ((dv_y, "A"), (dv_book, "D"), (dv_days, "E")):
    rs.add_data_validation(dv)
    dv.add(f"{rng}2:{rng}{LAST}")

ok_fill = PatternFill("solid", fgColor="D1FAE5")
err_fill = PatternFill("solid", fgColor="FEE2E2")
rs.conditional_formatting.add(f"R2:U{LAST}", FormulaRule(formula=['$R2="RESERVED"'], fill=ok_fill))
rs.conditional_formatting.add(f"R2:U{LAST}", FormulaRule(formula=['$R2="REJECTED"'], fill=err_fill))

rs.protection.sheet = True          # no password: guards formulas against accidental edits only
rs.protection.formatColumns = False
rs.protection.formatCells = False

# ---- TestResults (test-run file only) ----------------------------------------------------------
if TESTRUN:
    tr = wb.create_sheet("TestResults")
    tr.append(["Test", "Category", "Exp. status", "Exp. code", "Exp. copies left",
               "Obs. status", "Obs. code", "Obs. copies left", "Pass/Fail"])
    for i, c in enumerate(SUITE["cases"], start=2):
        tr.append([c["id"], c["category"], c["expectedStatus"], c["expectedCode"], c.get("expectedCopiesLeft", ""),
                   f"=Reservations!R{i}", f"=Reservations!S{i}", f"=Reservations!T{i}",
                   f'=IF(AND(F{i}=C{i},G{i}=D{i},IF(E{i}="",TRUE,H{i}=E{i})),"PASS","FAIL")'])
    n = len(SUITE["cases"]) + 1
    tr.append([])
    tr.append(["Total PASS", f'=COUNTIF(I2:I{n},"PASS")', "of", n - 1])
    for col, w in zip("ABCDEFGHI", [8, 50, 12, 11, 14, 12, 11, 14, 10]):
        tr.column_dimensions[col].width = w

# ---- Cosmetics + print layout ------------------------------------------------------------------
for ws in wb.worksheets:
    for cell in ws[1]:
        cell.font = HEAD_FONT
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.freeze_panes = "A2"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 1
    ws.print_options.gridLines = True
    ws.print_options.headings = True
for i, w in enumerate([9, 24, 24, 9, 8, 20, 22, 9, 7, 8, 8, 8, 8, 7, 7, 7, 9, 11, 9, 8, 50]):
    rs.column_dimensions[chr(65 + i)].width = w
bk.column_dimensions["B"].width = 30
bk.column_dimensions["G"].width = 16
ms.column_dimensions["B"].width = 62
rs.print_area = f"A1:U{len(SUITE['cases']) + 1 if TESTRUN else 21}"

out = HERE / ("library_reservation_testrun.xlsx" if TESTRUN else "library_reservation_lowcode.xlsx")
wb.save(out)
print("wrote", out.name)
