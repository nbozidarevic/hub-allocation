#include "GeneticAlgorithm.h"

GeneticAlgorithm::GeneticAlgorithm(Data* data,
                                   int popSize, int maxGen, int mutAm,
                                   SelectionStrategy ss, CrossoverStrategy cs,
                                   DuplicatesStrategy ds, StoppingCriteria sc)
{
    this->data = data;
    this->populationSize = popSize;
    this->maxGenerations = maxGen;
    this->mutationAmount = mutAm;
    this->selectionStrategy = ss;
    this->crossoverStrategy = cs;
    this->duplicatesStrategy = ds;
    this->stoppingCriteria = sc;
    
    this->population = new Chromosome*[this->populationSize];
    
    for (int i = 0; i < this->populationSize; ++i)
    {
        this->population[i] = 0;
    }
}

GeneticAlgorithm::~GeneticAlgorithm()
{
    for (int i = 0; i < this->populationSize; ++i)
    {
        delete this->population[i];
    }
    
    delete [] this->population;
}

void GeneticAlgorithm::run()
{  
    // Parameters
    
    printf("Broj cvorova: %d\n", this->data->n);
    printf("Broj cvorista: %d\n", this->data->p);
    printf("Broj cvorista povezanih sa jednim cvorom: %d\n", this->data->k);
    
    printf("\nVelicina populacije: %d\n", this->populationSize);
    printf("Kolicina mutacije: %d%%\n", this->mutationAmount);
    
    printf("\n");
    
    switch (this->selectionStrategy)
    {
        case RANDOM:
            printf("Selekcija hromozoma je nasumicna.\n");
            break;
        case TOURNAMENT:
            printf("Selekcija hromozoma je turnirska.\n");
            break;
        case ITERATIVE:
            printf("Selekcija hromozoma je iterativna.\n");
            break;
        case ROULETTE:
            printf("Selekcija hromozoma je rulet.\n");
            break;
    }
    
    switch (this->crossoverStrategy)
    {
        case ONE_POINT:
            printf("Ukrstanje hromozoma je jednotackasto.\n");
            break;
        case TWO_POINT:
            printf("Ukrstanje hromozoma je dvotackasto.\n");
            break;
    }
    
    switch (this->duplicatesStrategy)
    {
        case REGULAR:
            printf("Uklanjanje duplikata je regularno.\n");
            break;
        case PARTIALLY_MATCHED:
            printf("Uklanjanje duplikata je delimicno uskladjeno.\n");
            break;
    }
    
    switch (this->stoppingCriteria)
    {
        case MAX_GENERATIONS:
            printf("Kriterijum zaustavljanja je %d generacija.\n",
                    this->maxGenerations);
            break;
        case NO_IMPROVMENT:
            printf("Kriterijum zaustavljanja je bez napretka,");
            printf(" ili nakon %d generacija.\n", this->maxGenerations);
    }
    
    printf("\n");
    
    // Initialization
    
    this->startTime = clock();
        
    for (int i = 0; i < this->populationSize; ++i)
    {
        this->population[i] = new Chromosome(this);
        
        this->population[i]->generateRandom();
        
        assert(this->population[i]->sanityCheck());
    }
    
    int halfSize = this->populationSize / 2;
    
    int mutNum = (int)(this->population[0]->size * this->populationSize
                       * this->mutationAmount / 100.0);
    
    double *fitnessSum = new double[halfSize];
    
    double bestCost;
    int noImprovements;
    
    this->sortPopulation();
    
    this->initTime = clock();
    
    // Iterations
    
    this->currentGeneration = 1;
    
    for (int i = 1; i < this->maxGenerations; ++i)
    {
        printf("%d\n", i);
        
        // Check stopping criteria
        
        if (this->stoppingCriteria == StoppingCriteria::NO_IMPROVMENT)
        {            
            if (i == 1 || this->population[0]->getCost() < bestCost)
            {
                bestCost = this->population[0]->getCost();
                noImprovements = 1;
            }
            else
            {
                ++noImprovements;
            }
            
            // 100 generations without improvements
            
            if (noImprovements == 100)
            {
                break;
            }
        }
        
        // Discard expensive individuals
        
        for (int j = this->populationSize / 2; j < this->populationSize; ++j)
        {
            delete this->population[j];
        }
        
        // Crossover
        
        pair<Chromosome*, Chromosome*> newChromosomes;
        
        if (this->selectionStrategy == SelectionStrategy::ROULETTE)
        {
            // Add up fitnesses for roulette selection
            
            for (int j = 0; j < halfSize; ++j)
            {
                if (j == 0)
                {
                    fitnessSum[j] = 0;
                }
                else
                {
                    fitnessSum[j] = fitnessSum[j-1];
                }
                
                fitnessSum[j] += this->population[j]->getCost();
            }
        }
        
        for (int j = 0; j < halfSize; ++j)
        {
            if (this->selectionStrategy == SelectionStrategy::RANDOM)
            {
                int a, b;
                
                do
                {
                    a = rand() % halfSize;
                    b = rand() % halfSize;
                } while (a == b);
                
                newChromosomes = Chromosome::crossover(this->population[a],
                                                       this->population[b]);
            }
            else if (this->selectionStrategy == SelectionStrategy::TOURNAMENT)
            {
                int a, b, c;
                
                do
                {
                    a = rand() % halfSize;
                    b = rand() % halfSize;
                    c = rand() % halfSize;
                } while (a == b || a == c || b == c);
                
                if (this->population[a]->getCost() >
                    this->population[c]->getCost())
                {
                    swap(a, c);
                }
                
                if (this->population[b]->getCost() >
                    this->population[c]->getCost())
                {
                    swap(b, c);
                }
                
                newChromosomes = Chromosome::crossover(this->population[a],
                                                       this->population[b]);
            }
            else if (this->selectionStrategy == SelectionStrategy::ITERATIVE)
            {
                newChromosomes = Chromosome::crossover(this->population[j],
                                                       this->population[j+1]);
                
            }
            else if (this->selectionStrategy == SelectionStrategy::ROULETTE)
            {
                int a, b;
                
                do
                {
                    a = binSearchRoulette(randDouble(fitnessSum[halfSize-1]), fitnessSum);
                    b = binSearchRoulette(randDouble(fitnessSum[halfSize-1]), fitnessSum);
                } while (a == b);
                
                newChromosomes = Chromosome::crossover(this->population[a],
                                                       this->population[b]);
            }
            
            this->population[halfSize + j]
                = newChromosomes.first;
            
            this->population[halfSize + j + 1]
                = newChromosomes.second;
            
            assert(newChromosomes.first->sanityCheck());
            assert(newChromosomes.second->sanityCheck());
            
            ++j;
        }
        
        // Mutation
        
        for (int i = 0; i <= mutNum; ++i)
        {
            int x = rand() % this->populationSize;
            
            if (x < 2)
            {
                // Elitism
                
                continue;
            }
            
            this->population[x]->mutate();
            
            assert(this->population[x]->sanityCheck());
        }
        
        // Sort
        
        this->sortPopulation();
        
        ++this->currentGeneration;
    }
    
    delete fitnessSum;
    
    this->endTime = clock();
    
    // Result output
    
    if (currentGeneration == 0)
    {
        printf("Algoritam nije pokrenut\n");
        
        return;
    }

    printf("Broj generacija: %d\n\n", this->currentGeneration);
    printf("Vreme inicijalizacije:    %7.3fs\n",
           (float)(this->initTime - this->startTime) / CLOCKS_PER_SEC);
    printf("Vreme evolucije:          %7.3fs\n",
           (float)(this->endTime - this->initTime) / CLOCKS_PER_SEC);
    printf("Ukupno vreme izvrsavanja: %7.3fs\n",
           (float)(this->endTime - this->startTime) / CLOCKS_PER_SEC);
    
    printf("\nResenje: %.3lf\n", this->population[0]->getCost());
}

void GeneticAlgorithm::sortPopulation()
{
    sort(this->population, this->population + this->populationSize,
         [](Chromosome* x, Chromosome* y)
         {
             return x->getCost() < y->getCost();
         });
}

double GeneticAlgorithm::randDouble(double max)
{
    double coef = max / RAND_MAX;
    
    return rand() * coef;
}

int GeneticAlgorithm::binSearchRoulette(double val, double *fitnessSum)
{
    int l, m, r;
    
    l = 0;
    r = this->populationSize / 2 - 1;
    
    while (l != r)
    {
        m = (l + r) / 2;
        
        if (val <= fitnessSum[m])
        {
            r = m;
        }
        else
        {
            l = m + 1;
        }
    }
    
    return r;
}