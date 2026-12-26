#pragma once

typedef void (*IPCCommandHandler)(unsigned int, unsigned int, unsigned int);

void InitializeInterProcessorCommunication();

void SetArm9IPCCommandHandler(int command, IPCCommandHandler handler);

void HandleCommandReceivedFromArm7(); // used as IRQ 18 handler
