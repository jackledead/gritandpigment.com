#!/usr/bin/env python3
"""server/lobby_relay.py — Anonymous Server Browser & multi-faction room relay for HTML5 / Win10 / Pi 3."""
import asyncio, json, random
import websockets

PORT = 8916
ROOMS: dict[str, dict] = {}

def new_code() -> str:
    while True:
        c = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", k=4))
        if c not in ROOMS:
            return c

def room_summary() -> list[dict]:
    return [
        {
            "code": c, "name": r["name"], "players": len(r["peers"]),
            "max_players": r["max_players"], "has_pw": bool(r["password"]),
            "map_idx": r["map_idx"]
        }
        for c, r in ROOMS.items() if r["public"] and len(r["peers"]) > 0
    ]

async def handler(ws):
    room_code = None
    peer_id = f"SCAV-{random.randint(100, 999)}"
    try:
        async for raw in ws:
            msg = json.loads(raw)
            kind = msg.get("t")
            if kind == "list":
                await ws.send(json.dumps({"t": "rooms", "rooms": room_summary()}))
            elif kind == "host":
                room_code = new_code()
                max_p = max(2, min(4, int(msg.get("max_players", 2))))
                ROOMS[room_code] = {
                    "name": str(msg.get("name") or f"CONE-{room_code}")[:24],
                    "password": str(msg.get("password") or ""),
                    "public": bool(msg.get("public", True)),
                    "max_players": max_p,
                    "map_idx": int(msg.get("map_idx", 0)),
                    "peers": [ws],
                }
                await ws.send(json.dumps({"t": "room", "code": room_code, "you": peer_id, "slot": 0, "max_players": max_p}))
            elif kind == "join":
                c = str(msg.get("code", "")).upper().strip()
                pw = str(msg.get("password") or "")
                r = ROOMS.get(c)
                if not r:
                    await ws.send(json.dumps({"t": "err", "msg": "Room not found"}))
                    continue
                if r["password"] and pw != r["password"]:
                    await ws.send(json.dumps({"t": "err", "msg": "Wrong room password"}))
                    continue
                if len(r["peers"]) >= r["max_players"]:
                    await ws.send(json.dumps({"t": "err", "msg": "Room is full"}))
                    continue
                room_code = c
                slot = len(r["peers"])
                r["peers"].append(ws)
                await ws.send(json.dumps({"t": "room", "code": c, "you": peer_id, "slot": slot, "max_players": r["max_players"]}))
                for peer in list(r["peers"]):
                    if peer is not ws:
                        await peer.send(json.dumps({"t": "peer_join", "peer": peer_id, "slot": slot, "players": len(r["peers"])}))
            elif room_code and room_code in ROOMS:
                for peer in list(ROOMS[room_code]["peers"]):
                    if peer is not ws:
                        await peer.send(raw)
    finally:
        if room_code and room_code in ROOMS:
            r = ROOMS[room_code]
            if ws in r["peers"]:
                r["peers"].remove(ws)
            if not r["peers"]:
                del ROOMS[room_code]

async def main():
    print(f"Radiopunk Server Browser Relay live on ws://0.0.0.0:{PORT}")
    async with websockets.serve(handler, "0.0.0.0", PORT):
        await asyncio.Future()

if __name__ == "__main__":
    asyncio.run(main())