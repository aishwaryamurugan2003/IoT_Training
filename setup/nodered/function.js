const p = msg.payload;
msg.payload = [
  {
      voltage: Number(p.V),
      current: Number(p.I),
      power: Number(p.P),
      power_factor: Number(p.pf),
      kva: Number(p.KVA),
      energy: Number(p.Energy)
  },
  {
      device_id: String(p.dID)
  }
];


msg.timestamp = Number(p.timestamp) * 1000;


return msg;
