"""Writes the mockup artboards and canvas.json into ./project."""
import json
from pathlib import Path

OUT = Path(__file__).parent / "project"
INK, MUTED, LINE, ACC, SOFT, WARN = "#14201d", "#4d5c58", "#d5dedb", "#0f5c4d", "#e8f2ef", "#fdf0d5"
HEAD = "font-family:'Space Grotesk',system-ui,sans-serif"


def page(title, body, script="", bar="Sample data"):
    logic = script or "class Component extends DCLogic { renderVals() { return {}; } }"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Space+Grotesk:wght@600;700&display=swap">
<style>body{{margin:0}}a{{color:{ACC}}}a:hover{{color:{INK}}}</style>
</helmet>
<div style="width:390px;height:844px;box-sizing:border-box;padding:20px;display:flex;flex-direction:column;gap:12px;background:#ffffff;color:{INK};font-family:Inter,system-ui,sans-serif;font-size:15px;line-height:1.4;overflow:hidden">
<div style="font-size:13px;color:{MUTED}">{bar}</div>
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":844}}}}'>
{logic}
</script>
</body>
</html>
"""


def h1(t):
    return f'<h1 style="margin:0;{HEAD};font-size:26px;line-height:1.15">{t}</h1>'


def text(t, muted=False):
    return f'<div style="color:{MUTED if muted else INK}">{t}</div>'


def btn(label, href, primary=True):
    bg, fg = (ACC, "#ffffff") if primary else ("#ffffff", ACC)
    return (f'<a href="{href}" style="display:flex;align-items:center;justify-content:center;min-height:48px;'
            f'border-radius:10px;border:1.5px solid {ACC};background:{bg};color:{fg};font-weight:600;text-decoration:none">{label}</a>')


def box(inner, bg="#ffffff"):
    return f'<div style="border:1px solid {LINE};border-radius:12px;padding:12px;background:{bg};display:flex;flex-direction:column;gap:6px">{inner}</div>'


def row(a, b):
    return f'<div style="display:flex;justify-content:space-between;gap:12px"><span style="color:{MUTED}">{a}</span><span style="font-weight:600;text-align:right">{b}</span></div>'


def photo(label, h):
    return f'<div data-picture-slot style="width:100%;height:{h}px;border-radius:12px;background:{SOFT};display:flex;align-items:center;justify-content:center;color:{MUTED};flex-shrink:0">{label}</div>'


def field(label, value):
    return (f'<label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:{MUTED}">{label}'
            f'<input value="{value}" readonly style="min-height:44px;border:1px solid {LINE};border-radius:10px;padding:0 12px;font:inherit;font-size:15px;color:{INK}"></label>')


def drawing(h, exact):
    mark = (f'<circle cx="190" cy="{h//2}" r="9" fill="{ACC}" stroke="#ffffff" stroke-width="3"/>' if exact
            else f'<circle cx="190" cy="{h//2}" r="{min(60, h//2 - 8)}" fill="{ACC}" fill-opacity="0.18" stroke="{ACC}" stroke-width="2"/>')
    label = "Map showing the property" if exact else "Map showing the approximate area"
    return (f'<svg role="img" aria-label="{label}" viewBox="0 0 350 {h}" width="100%" height="{h}" style="border-radius:12px;background:{SOFT};flex-shrink:0">'
            f'<path d="M0 {h*0.3:.0f} L350 {h*0.45:.0f}" stroke="#ffffff" stroke-width="12"/>'
            f'<path d="M110 0 L140 {h}" stroke="#ffffff" stroke-width="8"/><path d="M250 0 L225 {h}" stroke="#ffffff" stroke-width="8"/>'
            f'<path d="M0 {h*0.8:.0f} L350 {h*0.72:.0f}" stroke="#ffffff" stroke-width="6"/>{mark}</svg>')


SPACER = '<div style="flex:1"></div>'


def card(name, where, price, free):
    return (f'<a href="Listing.dc.html" style="display:flex;flex-direction:column;gap:6px;border:1px solid {LINE};border-radius:12px;padding:10px;text-decoration:none;color:{INK}">'
            f'{photo("Room photo", 96)}<strong style="{HEAD};font-size:17px">{name}</strong>'
            f'<span style="color:{MUTED}">{where}</span><span style="display:flex;justify-content:space-between;gap:8px"><strong>{price}</strong><span style="color:{ACC};font-weight:600">{free}</span></span></a>')


screens = {}

screens["Main"] = ("1. Student: search", page("Search", h1("Find a room near campus")
    + field("Area or school", "North Gate")
    + '<div style="display:flex;gap:8px">' + "".join(
        f'<span style="border:1px solid {LINE};border-radius:999px;padding:6px 12px;font-size:13px">{c}</span>'
        for c in ["Under GH₵4,000", "Female", "2 in a room"]) + "</div>"
    + card("Palm Court Hostel", "North Gate, 6 minutes' walk", "GH₵3,000 a year", "2 beds free")
    + card("Adom Lodge", "North Gate, 12 minutes' walk", "GH₵5,500 a year", "1 room free")
    + SPACER + btn("Landlord? See your dashboard", "Landlord.dc.html", False)))

screens["Listing"] = ("2. Student: listing", page("Listing",
    photo("Room photos", 150) + h1("Palm Court Hostel")
    + text("North Gate. Checked by our team.", True)
    + box(row("Room", "2 in a room, female") + row("Let by", "Bed space") + row("Free now", "2 beds") + row("Price per bed", "GH₵3,000 a year"))
    + text("Water tank, study desk, wardrobe per person, gate locked at 11 pm.")
    + box(text("The exact address is shown when your viewing is confirmed. Phone numbers are shared after rent is paid here.", True), SOFT)
    + SPACER + btn("Book a viewing", "Viewing.dc.html") + btn("See area on map", "Map.dc.html", False)
    + btn("Message the landlord", "Chat.dc.html", False) + btn("Back to search", "Main.dc.html", False)))

CHAT = r"""class Component extends DCLogic {
  state = { draft: 'Call me on 0240 000 000', warned: false, sent: [] };
  renderVals() {
    const hide = (t) => t
      .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email hidden]')
      .replace(/(https?:\/\/|www\.)\S+/gi, '[link hidden]')
      .replace(/\+?\d(?:[\s().-]*\d){6,}/g, '[number hidden]');
    return {
      draft: this.state.draft,
      warned: this.state.warned,
      sent: this.state.sent,
      type: (e) => this.setState({ draft: e.target.value }),
      send: () => {
        const raw = this.state.draft.trim();
        if (!raw) return;
        const clean = hide(raw);
        this.setState({ sent: [...this.state.sent, { text: clean }].slice(-3), draft: '', warned: clean !== raw });
      },
    };
  }
}"""


def bubble(t, mine):
    return (f'<div style="align-self:{"flex-end" if mine else "flex-start"};max-width:280px;border-radius:14px;padding:10px 12px;'
            f'background:{ACC if mine else SOFT};color:{"#ffffff" if mine else INK}">{t}</div>')


screens["Chat"] = ("3. Messages (try typing a number)", page("Messages",
    h1("Palm Court Hostel") + text("Messages are saved. Our team reads them only if someone reports a problem.", True)
    + bubble("Good morning. Is the bed space still free for next session?", True)
    + bubble("Yes, two are free. You can book a viewing for Saturday.", False)
    + f'<sc-for list="{{{{ sent }}}}" as="m" hint-placeholder-count="0"><div style="align-self:flex-end;max-width:280px;border-radius:14px;padding:10px 12px;background:{ACC};color:#ffffff;overflow-wrap:anywhere">{{{{ m.text }}}}</div></sc-for>'
    + f'<sc-if value="{{{{ warned }}}}" hint-placeholder-val="{{{{ false }}}}">' + box(text("Contact details are hidden until rent is paid on the platform. This protects your payment and your record."), WARN) + "</sc-if>"
    + SPACER
    + f'<label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:{MUTED}">Your message<input value="{{{{ draft }}}}" onChange="{{{{ type }}}}" style="min-height:48px;border:1px solid {LINE};border-radius:10px;padding:0 12px;font:inherit;font-size:15px"></label>'
    + f'<button type="button" onClick="{{{{ send }}}}" style="min-height:48px;border:0;border-radius:10px;background:{ACC};color:#ffffff;font:inherit;font-weight:600">Send</button>'
    + btn("Back to listing", "Listing.dc.html", False), CHAT))

screens["Viewing"] = ("4. Student: viewing pass", page("Viewing confirmed",
    h1("Viewing confirmed")
    + box(row("When", "Saturday, 10:00") + row("Where", "14 Sample Road, North Gate") + row("Who", "The caretaker"))
    + drawing(130, True) + btn("Get directions", "#", False)
    + box(text("Give this code to the caretaker when you arrive", True)
          + f'<div style="{HEAD};font-size:44px;letter-spacing:8px;text-align:center">4821</div>', SOFT)
    + box(f'<strong>Do not pay anyone at the viewing</strong>' + text("A room is only held for you when you pay here. Cash paid outside gives you no contract, no receipt and no help from us."), WARN)
    + SPACER + btn("I like it: apply", "Sign.dc.html") + btn("Report a problem", "Chat.dc.html", False)))

screens["Sign"] = ("5. Student: sign contract", page("Sign contract",
    h1("Your contract") + box(text("The landlord accepted. Bed 2 is held for you for 48 hours.", True), SOFT)
    + box(row("Tenant", "Ama Sample") + row("Room", "Bed 2, Room 7") + row("Period", "2027/28 academic year") + row("Rent", "GH₵3,000") + row("House rules", "Attached"))
    + box(text("The full terms appear here for you to read before signing. A lawyer should write the template.", True))
    + field("Type your full name", "Ama Sample") + field("Code sent to your phone", "000000")
    + SPACER + btn("Sign contract", "Pay.dc.html") + btn("Not now", "Listing.dc.html", False)))

screens["Pay"] = ("6. Student: pay", page("Pay rent",
    h1("Pay GH₵3,000") + box(row("Bed space", "Palm Court, Bed 2") + row("Rent", "GH₵3,000") + row("Extra charge to you", "None"))
    + field("Mobile money number", "0240 000 000")
    + box(f"<strong>What paying here gives you</strong>" + text("The bed is marked as yours. You get the signed contract and a receipt. We have the record if there is a dispute. The landlord's phone number is shared with you."), SOFT)
    + text("This is a mockup. No money moves.", True)
    + SPACER + btn("Pay with mobile money", "Landlord.dc.html") + btn("Back to contract", "Sign.dc.html", False)))

screens["Landlord"] = ("7. Landlord: dashboard", page("Landlord dashboard",
    h1("Palm Court Hostel")
    + box(row("Rooms let whole", "1 free of 4") + row("Bed spaces", "2 free of 16"), SOFT)
    + box('<strong>Viewing on Saturday, 10:00</strong>' + text("Ama S. Enter the code the student shows you.", True) + field("Viewing code", "4821"))
    + box('<strong>After a viewing</strong>' + text("Did Kofi S. take the room?")
          + '<div style="display:flex;gap:8px"><div style="flex:1">' + btn("Yes", "#", False) + '</div><div style="flex:1">' + btn("No", "#", False) + "</div></div>")
    + box(row("Room 7, Bed 2", "Paid") + row("Room 3, Bed 1", "Awaiting signature") + row("Room 5, whole", "Free"))
    + box(text("Our 5% fee applies to anyone who viewed through us, for 6 months, however they pay.", True), WARN)
    + SPACER + '<div style="display:flex;gap:8px"><div style="flex:1">' + btn("Messages", "Chat.dc.html") + '</div><div style="flex:1">' + btn("Map location", "Location.dc.html", False) + "</div></div>" + btn("Back to student view", "Main.dc.html", False)))

screens["Map"] = ("8. Student: map", page("Map",
    h1("Where is Palm Court?") + drawing(420, False)
    + box(text("This circle shows the area. The exact spot and directions appear when your viewing is confirmed.", True), SOFT)
    + SPACER + btn("Book a viewing", "Viewing.dc.html") + btn("Back to listing", "Listing.dc.html", False)))

LOC = r"""class Component extends DCLogic {
  state = { lat: '', lng: '' };
  renderVals() {
    return {
      lat: this.state.lat,
      lng: this.state.lng,
      typeLat: (e) => this.setState({ lat: e.target.value }),
      typeLng: (e) => this.setState({ lng: e.target.value }),
      here: () => this.setState({ lat: '5.600000', lng: '-0.200000' }),
    };
  }
}"""


def coord(label, name, handler):
    return (f'<label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:{MUTED};flex:1;min-width:0">{label}'
            f'<input value="{{{{ {name} }}}}" onChange="{{{{ {handler} }}}}" inputmode="decimal" style="min-width:0;min-height:44px;border:1px solid {LINE};border-radius:10px;padding:0 12px;font:inherit;font-size:15px;color:{INK}"></label>')


screens["Location"] = ("9. Landlord: location", page("Property location",
    h1("Property location") + text("Optional. It helps students find you. You can publish without it.", True)
    + f'<button type="button" onClick="{{{{ here }}}}" style="min-height:48px;border:0;border-radius:10px;background:{ACC};color:#ffffff;font:inherit;font-weight:600">Use my current location</button>'
    + '<div style="display:flex;gap:8px">' + coord("Latitude", "lat", "typeLat") + coord("Longitude", "lng", "typeLng") + "</div>"
    + drawing(300, True) + text("On the real site you can also drag the pin.", True)
    + SPACER + btn("Save location", "Landlord.dc.html") + btn("Skip for now", "Landlord.dc.html", False), LOC))

OUT.mkdir(exist_ok=True)
boards, order = {}, []
for i, (name, (title, html)) in enumerate(screens.items()):
    path = f"{name}.dc.html"
    (OUT / path).write_text(html, encoding="utf-8", newline="\n")
    boards[path] = {"x": (i % 4) * 470, "y": (i // 4) * 964, "w": 390, "h": 844, "title": title, "is_interactive": True}
    order.append(path)

index = {"v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-30T12:00:00Z"}, "title": "Hostel platform mockups",
         "launch": {"view": "canvas"}, "pages": [], "boards": boards, "order": order, "notes": {}, "designSystems": []}
(OUT / "canvas.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
print(len(order), "screens")
