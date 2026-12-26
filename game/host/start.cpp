// What a DS and its firmware leave in memory before a cartridge's program runs.
#include "host.h"

#define AT(type, address) (*(volatile type*)(address))
#define CHIP_ID 0x3fc2
#define CARTRIDGE_HEADER 0x027ffe00
// The original's table of constructors, one word each.
#define CONSTRUCTORS 0x020eeb18
#define CONSTRUCTORS_END 0x020eebc0

extern "C" void GameMain();
extern "C" void __wasm_call_ctors();

/** The settings of the DS's owner, as the firmware leaves them. */
static void writeUserSettings()
{
    volatile unsigned char* settings = &AT(unsigned char, 0x027ffc80);
    settings[0x00] = 5; // version
    settings[0x02] = 4; // favourite colour
    settings[0x03] = settings[0x04] = 1; // birthday
    const char* name = "Player";
    for (int i = 0; name[i]; i++) settings[0x06 + 2 * i] = name[i];
    settings[0x1a] = 6;
    AT(unsigned short, 0x027ffce4) = 0x0400 | gInput.language;
}

/** Runs the game, on the main context's stack. The server has put the program in memory. */
extern "C" void StartGame()
{
    host_read_rom(0, (void*)CARTRIDGE_HEADER, 0x160);
    AT(unsigned int, 0x027ff800) = AT(unsigned int, 0x027ffc00) = CHIP_ID;
    AT(unsigned short, 0x027ffc10) = 0x5835;
    AT(unsigned short, 0x027ffc40) = 1; // started from a cartridge
    writeUserSettings();
    gHost.nextVBlank = CYCLES_PER_FRAME;
    AT(unsigned short, 0x04000130) = 0x3ff;
    AT(unsigned short, 0x027fffa8) = 0x2c00;

    __wasm_call_ctors(); // the objects this build made itself
    for (void (**constructor)() = (void (**)())CONSTRUCTORS; constructor != (void (**)())CONSTRUCTORS_END; constructor++)
        if (*constructor != NULL) (*constructor)();
    GameMain();
}
