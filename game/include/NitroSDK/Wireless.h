#pragma once

// On wasm the trailing arguments travel in a buffer. A fixed-argument
// declaration can have the same wasm signature but pass a value as its address.
extern "C" int CheckWirelessState_020d424c(int stateCount, ...);
extern "C" int SendWirelessCommand_020d40bc(int command, unsigned short paramCount, ...);
