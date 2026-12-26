#include <globaldefs.h>

// USA: ComputeWeekday_020cfc00  (NitroSDK: RTC_GetDayOfWeek)
extern "C" ARM int ComputeWeekday_020cfc00(const unsigned int date[4]) {
    int century;
    int year = (int)(2000 + date[0]);
    int month = (int)date[1];
    int day = (int)date[2];

    month -= 2;

    if (month < 1) {
        month += 12;
        --year;
    }

    century = year / 100;
    year %= 100;
    return ((26 * month - 2) / 10 + day + year + year / 4 + century / 4 + 5 * century) % 7;
}
