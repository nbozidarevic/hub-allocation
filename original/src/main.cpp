#include <iostream>
#include <cstdio>
#include <cstring>
#include <ctime>

#include "Data.h"
#include "GeneticAlgorithm.h"
#include "Bruteforce.h"

using namespace std;

Data *dataset;
GeneticAlgorithm *ga;
Bruteforce *bf;

// Default values

int populationSize = 128;
int maxGenerations = 500;
int mutationAmount = 5;
DatasetType datasetType = DatasetType::AP;
SelectionStrategy selectionStrategy = SelectionStrategy::ITERATIVE;
CrossoverStrategy crossoverStrategy = CrossoverStrategy::ONE_POINT;
DuplicatesStrategy duplicatesStrategy = DuplicatesStrategy::REGULAR;
StoppingCriteria stoppingCriteria = StoppingCriteria::MAX_GENERATIONS;

bool showUsage = false;
bool bruteforce = false;

int strtoint(char* s)
{
    // Convert string to positive integer not bigger than 100000
    
    int x = 0;
    int i = 0;
    
    while (s[i] != 0)
    {
        if (s[i] < '0' || s[i] > '9')
        {
            return 0;
        }
        
        x = 10*x + s[i] - '0';
            
        if (x > 100000)
        {
            return 0;
        }
        
        ++i;
    }
    
    return x;
}

void parseArguments(int argc, char** argv)
{
    for (int i = 0; i < argc; ++i)
    {
        if (strcmp(argv[i], "-h") == 0)
        {
            // Help - show usage
            
            showUsage = true;
            return;
        }
        else if (strcmp(argv[i], "-b") == 0)
        {
            // Use bruteforce algorithm
            
            bruteforce = true;
        }
        else if (strcmp(argv[i], "-pop") == 0)
        {
            // Set population size
            
            int newPopSize;
            
            if (i + 1 == argc || (newPopSize = strtoint(argv[i+1])) == 0)
            {
                cout << "Uneta vrednost za velicinu populacije je neispravna.";
                cout << " Koristice se vrednost " << populationSize << ".";
                cout << endl;
            }
            else
            {
                populationSize = newPopSize;
            }
            
            ++i;
        }
        else if (strcmp(argv[i], "-mut") == 0)
        {
            // Set mutation amount
            
            int newMutAmount;
            
            if (i + 1 == argc || (newMutAmount = strtoint(argv[i+1])) == 0
                || newMutAmount > 100)
            {
                cout << "Uneta vrednost za kolicinu mutacije je neispravna.";
                cout << " Koristice se vrednost " << mutationAmount << "%.";
                cout << endl;
            }
            else
            {
                mutationAmount = newMutAmount;
            }
            
            ++i;
        }
        else if (strcmp(argv[i], "-gen") == 0)
        {
            // Set number of generations
            
            int newMaxGen;
            
            if (i + 1 == argc || (newMaxGen = strtoint(argv[i+1])) == 0)
            {
                cout << "Uneta vrednost za broj generacija je neispravna.";
                cout << " Koristice se vrednost " << maxGenerations << ".";
                cout << endl;
            }
            else
            {
                maxGenerations = newMaxGen;
            }
            
            ++i;
        }
        else if (strcmp(argv[i], "-data") == 0)
        {
            // Set data type
            
            if (i + 1 == argc)
            {
                cout << "Nije unet tip ulaznih podataka. Koristice se AP.";
                cout << endl;
            }
            else if (strcmp(argv[i+1], "ap") == 0)
            {
                datasetType = DatasetType::AP;
            }
            else if (strcmp(argv[i+1], "cab") == 0)
            {
                datasetType = DatasetType::CAB;
            }
            else
            {
                cout << "Uneti tip ulaznih podataka nije prepoznat.";
                cout << " Koristice se AP.";
                cout << endl;
            }
        }
        else if (strcmp(argv[i], "-sel") == 0)
        {
            // Set selection strategy
            
            if (i + 1 == argc)
            {
                cout << "Nije unet nacin selekcije.";
                cout << " Koristice se iterativna selekcija.";
                cout << endl;
            }
            else if (strcmp(argv[i+1], "rand") == 0)
            {
                selectionStrategy = SelectionStrategy::RANDOM;
            }
            else if (strcmp(argv[i+1], "tour") == 0)
            {
                selectionStrategy = SelectionStrategy::TOURNAMENT;
            }
            else if (strcmp(argv[i+1], "it") == 0)
            {
                selectionStrategy = SelectionStrategy::ITERATIVE;
            }
            else if (strcmp(argv[i+1], "rlt") == 0)
            {
                selectionStrategy = SelectionStrategy::ROULETTE;
            }
            else
            {
                cout << "Uneti nacin selekcije nije prepoznat.";
                cout << " Koristice se iterativna selekcija.";
                cout << endl;
            }
        }
        else if (strcmp(argv[i], "-co") == 0)
        {
            // Set crossover strategy
            
            if (i + 1 == argc)
            {
                cout << "Nije unet nacin ukrstanja.";
                cout << " Koristice se jednotackasto.";
                cout << endl;
            }
            else if (strcmp(argv[i+1], "1") == 0)
            {
                crossoverStrategy = CrossoverStrategy::ONE_POINT;
            }
            else if (strcmp(argv[i+1], "2") == 0)
            {
                crossoverStrategy = CrossoverStrategy::TWO_POINT;
            }
            else
            {
                cout << "Uneti nacin ukrstanja nije prepoznat.";
                cout << " Koristice se jednotackasto.";
                cout << endl;
            }
        }
        else if (strcmp(argv[i], "-dup") == 0)
        {
            // Set duplicates resolution strategy
            
            if (i + 1 == argc)
            {
                cout << "Nije unet nacin resavanja duplikata.";
                cout << " Koristice se obicno jedno/dvotackasto.";
                cout << endl;
            }
            else if (strcmp(argv[i+1], "reg") == 0)
            {
                duplicatesStrategy = DuplicatesStrategy::REGULAR;
            }
            else if (strcmp(argv[i+1], "pm") == 0)
            {
                duplicatesStrategy = DuplicatesStrategy::PARTIALLY_MATCHED;
            }
            else
            {
                cout << "Uneti nacin resavanja duplikata nije prepoznat.";
                cout << " Koristice se obicno jedno/dvotackasto.";
                cout << endl;
            }
        }
        else if (strcmp(argv[i], "-stop") == 0)
        {
            // Set stopping criteria
            
            if (i + 1 == argc)
            {
                cout << "Nije unet kriterijum zaustavljanja.";
                cout << " Koristice se broj generacija.";
                cout << endl;
            }
            else if (strcmp(argv[i+1], "gen") == 0)
            {
                stoppingCriteria = StoppingCriteria::MAX_GENERATIONS;
            }
            else if (strcmp(argv[i+1], "imp") == 0)
            {
                stoppingCriteria = StoppingCriteria::NO_IMPROVMENT;
            }
            else
            {
                cout << "Uneti kriterijum zaustavljanja nije prepoznat.";
                cout << " Koristice se broj generacija.";
                cout << endl;
            }
        }
    }
    
    // Check if an invalid duplicates strategy has been selected
    
    if (crossoverStrategy == CrossoverStrategy::ONE_POINT
        && duplicatesStrategy != DuplicatesStrategy::REGULAR)
    {
        duplicatesStrategy = DuplicatesStrategy::REGULAR;
    }
    
    cout << endl;
}

void printUsage()
{
    cout << "Upotreba:" << endl;
    cout << "  diplomski_rad [opcije] < ulazni_podaci" << endl;
    cout << "    -h        Ispisuje ovo uputstvo" << endl;
    cout << "    -b        Koristi bruteforce algoritam" << endl;
    cout << "    -pop P    Postavlja velicinu populacije na P" << endl;
    cout << "              Podrazumevana vrednost je 128" << endl;
    cout << "    -gen G    Postavlja broj generacija na G" << endl;
    cout << "              Podrazumevana vrednost je 500" << endl;
    cout << "    -mut M    Postavlja kolicinu mutacije na M%" << endl;
    cout << "              Podrazumevana vrednost je 5%" << endl;
    cout << "    -data D   Postavlja tip ulazne datoteke na D" << endl;
    cout << "              D moze biti 'ap' ili 'cab'" << endl;
    cout << "              Podrazumevana vrednost je AP" << endl;
    cout << "    -sel S    Postavlja nacin selekcije na S" << endl;
    cout << "              Selekcija moze biti:" << endl;
    cout << "                  Nasumicna  - 'rand'" << endl;
    cout << "                  Turnirska  - 'tour'" << endl;
    cout << "                  Iterativna - 'it'" << endl;
    cout << "                  Rulet      - 'rlt'" << endl;
    cout << "              Podrazumevana je iterativna selekcija" << endl;
    cout << "    -co C     Postavlja nacin ukrstanja na C" << endl;
    cout << "              C moze biti 1 ili 2 (jedno/dvotackasto)" << endl;
    cout << "              Podrazumevano ukrstanje je jednotackasto" << endl;
    cout << "    -dup D    Postavlja nacin resavanja duplikata na D" << endl;
    cout << "              Resavanja duplikata moze biti:" << endl;
    cout << "                  Obicno jedno/dvotackasto - 'reg'" << endl;
    cout << "                  Delimicno, dvotackasto   - 'pm'" << endl;
    cout << "              Podrazumevano je obicno jednotackasto" << endl;
    cout << "    -stop S   Postavlja kriterijum zaustavljanja na S" << endl;
    cout << "              C moze biti 1 ili 2 (jedno/dvotackasto)" << endl;
    cout << "              Kriterijum moze biti:" << endl;
    cout << "                  Broj generacija - 'gen'" << endl;
    cout << "                  Nema napretka   - 'imp'" << endl;
    cout << "              Podrazumevan kriterijum je broj generacija" << endl;
}

int main(int argc, char** argv)
{
    // Set seed for random
    
    srand((unsigned int)time(0));
    
    // Parse command line arguments
    
    parseArguments(argc, argv);
    
    // Print usage
    
    if (showUsage)
    {
        printUsage();
        return 0;
    }

    // Read input data
    
    dataset = new Data(datasetType);

    // Initialize algorithms
    
    ga = new GeneticAlgorithm(dataset,
                              populationSize, maxGenerations, mutationAmount,
                              selectionStrategy, crossoverStrategy,
                              duplicatesStrategy, stoppingCriteria);
    
    bf = new Bruteforce(dataset);
    
    // Run the desired algorithm
    
    if (bruteforce)
    {
        bf->run();
    }
    else
    {
        ga->run();
    }
    
    // Clean up
    
    delete dataset;
    delete ga;
    delete bf;
    
    cout << endl;
    
    return 0;
}
