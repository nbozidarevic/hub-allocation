#ifndef __DiplomskiRad__GeneticAlgorithm__
#define __DiplomskiRad__GeneticAlgorithm__

#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <algorithm>
#include <random>

#include "Data.h"
#include "Chromosome.h"

using namespace std;

enum SelectionStrategy
{
    RANDOM,
    TOURNAMENT,
    ITERATIVE,
    ROULETTE
};

enum CrossoverStrategy
{
    ONE_POINT,
    TWO_POINT
};

enum DuplicatesStrategy
{
    REGULAR,
    PARTIALLY_MATCHED
};

enum StoppingCriteria
{
    MAX_GENERATIONS,
    NO_IMPROVMENT
};

class Chromosome;

class GeneticAlgorithm
{
public:
    Data* data;
    Chromosome** population;
    
    int populationSize;
    int maxGenerations;
    int mutationAmount;
    SelectionStrategy selectionStrategy;
    CrossoverStrategy crossoverStrategy;
    DuplicatesStrategy duplicatesStrategy;
    StoppingCriteria stoppingCriteria;
    
    int currentGeneration = 0;
    clock_t startTime;
    clock_t initTime;
    clock_t endTime;
    
    
    GeneticAlgorithm(Data* data, int popSize, int maxGen, int mutAm,
                     SelectionStrategy ss, CrossoverStrategy cs,
                     DuplicatesStrategy ds, StoppingCriteria sc);
    ~GeneticAlgorithm();
    
    void run();
    void sortPopulation();

private:
    double randDouble(double max);
    int binSearchRoulette(double val, double *fitnessSum);
};

#endif
