#include <globaldefs.h>

extern "C" int GetCurrentTime_020cf1a8(int time);

extern unsigned int gClockSeededSequenceNumber_020f2304;

// USA: GetNextClockSeededSequenceNumber_020d4dd4
extern "C" ARM unsigned short GetNextClockSeededSequenceNumber_020d4dd4(void) {
    unsigned int time[3];
    if (gClockSeededSequenceNumber_020f2304 == 0x10000) {
        if (GetCurrentTime_020cf1a8((int)time) == 0) {
            gClockSeededSequenceNumber_020f2304 = (unsigned short)(time[2] + (time[1] << 8));
        }
    }
    return gClockSeededSequenceNumber_020f2304 = (unsigned short)(gClockSeededSequenceNumber_020f2304 + 1);
}
