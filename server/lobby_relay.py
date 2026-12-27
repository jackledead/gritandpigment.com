#!/usr/bin/env python3
"""server/lobby_relay.py — Lightweight anonymous 4-letter room relay for HTML5 / Win10 / Pi 3."""
import asyncio, json, random, string
import websockets

PORT = 8916
ROOMS: dict[str, set] = {}

def new_code() -> str:
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", k=4))
        if code not in ROOMS:
            return code

async def handler(ws):
    room_code = None
    peer_id = f"SCAV-{random.randint(100, 999)}"
    try:
        async for raw in ws:
            msg = json.loads(raw)
            kind = msg.get("t")
            if kind == "host":
                room_code = new_code()
                ROOMS[room_code] = {ws}
                await ws.send(json.dumps({"t": "room", "code": room_code, "you": peer_id, "slot": 0}))
            elif kind == "join":
                c = str(msg.get("code", "")).upper().strip()
                if c not in ROOMS or len(ROOMS[c]) >= 4:
                    await ws.send(json.dumps({"t": "err", "msg": "Room not found or full"}))
                    continue
                room_code = c
                slot = len(ROOMS[c])
                ROOMS[c].add(ws)
                await ws.send(json.dumps({"t": "room", "code": room_code, "you": peer_id, "slot": slot}))
                for peer in list(ROOMS[c]):
                    if peer is not ws:
                        await peer.send(json.dumps({"t": "peer_join", "peer": peer_id, "slot": slot}))
            elif room_code and room_code in ROOMS:
                for peer in list(ROOMS[room_code]):
                    if peer is not ws:
                        await peer.send(raw)
    finally:
        if room_code and room_code in ROOMS:
            ROOMS[room_code].discard(ws)
            if not ROOMS[room_code]:
                del ROOMS[room_code]

async def main():
    print(f"Radiopunk Anonymous Relay listening on ws://0.0.0.0:{PORT}")
    async with websockets.serve(handler, "0.0.0.0", PORT):
        await asyncio.Future()

if __name__ == "__main__":
    asyncio.run(main())