#include "host.h"
#include <globaldefs.h>

extern "C" void* memset(void* arg0, int arg1, unsigned int arg2) {
    unsigned int address = (unsigned int)arg0;
    if (address >= 0x05000000 && address < 0x07000000)
        host_map_row(nullptr, arg0, arg2, (unsigned char)arg1);
    unsigned char* to = (unsigned char*)arg0;
    while (arg2-- != 0) *to++ = arg1;
    return arg0;
}
