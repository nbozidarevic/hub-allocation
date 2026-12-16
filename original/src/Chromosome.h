#ifndef __DiplomskiRad__Chromosome__
#define __DiplomskiRad__Chromosome__

#include <cstdio>
#include <cstdlib>
#include <utility>
#include <vector>
#include <set>
#include <cfloat>
#include <cassert>

#include "GeneticAlgorithm.h"

using namespace std;

class GeneticAlgorithm;

class Chromosome
{
public:
    GeneticAlgorithm* ga;
    int* data;
    int size;
    bool costCalculated = false;
    double cost;
    
    Chromosome(GeneticAlgorithm* ga);
    ~Chromosome();
    
    void randomPermutation(int* data, int len);
    void generateRandom();
    void output();
    pair<int, int> getRange(int pos);
    void mutate();
    
    double getCost();
    
    bool sanityCheck();
    
    static pair<Chromosome*, Chromosome*> crossover(Chromosome* a,
                                                    Chromosome* b);
    
    static void fixDuplicatesRegular(pair<Chromosome*, Chromosome*> newChr,
                                     int pos, pair<int, int> range);
    static void fixDuplicatesPartially(pair<Chromosome*, Chromosome*> newChr,
                                       int posA, int posB, pair<int, int> range);    
};

#endif
