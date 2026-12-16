#ifndef __DiplomskiRad__Bruteforce__
#define __DiplomskiRad__Bruteforce__

#include <ctime>

#include "Data.h"

using namespace std;

class Bruteforce
{
public:
    Data* data;
    int size;
    
    int* solution;
    int* currentSolution;
    int* hubs;
    double cost;
    
    clock_t startTime;
    clock_t endTime;
    
    Bruteforce(Data* data);
    ~Bruteforce();
    
    void run();
    void chooseValue(int pos);
    void checkSolution();
};

#endif
