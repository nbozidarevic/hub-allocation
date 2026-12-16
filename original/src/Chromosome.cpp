#include "Chromosome.h"

using namespace std;

Chromosome::Chromosome(GeneticAlgorithm* ga)
{
    this->ga = ga;
    
    this->size = this->ga->data->n
                 + (this->ga->data->n - this->ga->data->p) * this->ga->data->p;
    
    this->data = new int[this->size];
}

Chromosome::~Chromosome()
{
    delete [] data;
}

void Chromosome::randomPermutation(int *data, int len)
{
    for (int i = 0; i < len; ++i)
    {
		data[i] = i;
	}
    
	for (int i = len-1; i > 0; --i)
    {
		int j = rand() % (i+1);
		swap(data[i], data[j]);
	}
}

void Chromosome::generateRandom()
{
    int n = this->ga->data->n;
    int p = this->ga->data->p;
    
    randomPermutation(this->data, n);
    
    for (int i = 0, remaining = n - p; i < remaining; ++i)
    {
        randomPermutation(this->data + n + i * p, p);
    }
}

void Chromosome::output()
{
    int n = this->ga->data->n;
    int p = this->ga->data->p;
    
    // Output hub ordering
    
    for (int i = 0; i < n; ++i)
    {
        printf("%d ", this->data[i]);
    }
    
    // For each non-hub, output hub ordering
    
    for (int i = 0; i < n - p; ++i)
    {
        printf("| ");
        
        for (int j = 0; j < p; ++j)
        {
            printf("%d ", this->data[n + i * p + j]);
        }
    }
    
    // Print out the cost for this solution
    
    printf(":: %.2lf", this->getCost());
    
    printf("\n");
}

pair<int, int> Chromosome::getRange(int pos)
{
    int n = this->ga->data->n;
    int p = this->ga->data->p;
    
    // If the position is at the beginning
    
    if (pos < n)
    {
        return make_pair(0, n - 1);
    }
    
    // If it's not, find the start of its range
    
    int start = n + ((pos - n) / p) * p;
    
    return make_pair(start, start + p - 1);
}

void Chromosome::mutate()
{
    // Choose first position
    
    int a = rand() % this->size;
    
    // Choose the second position in the proper range
    
    pair<int, int> range = getRange(a);
    
    if (range.first == 0)
    {
        if (a < this->ga->data->p)
        {
            range.first = this->ga->data->p;
        }
        else
        {
            range.second = this->ga->data->p - 1;
        }
    }
    else
    {
        if (a < range.first + this->ga->data->k)
        {
            range.first += this->ga->data->k;
        }
        else
        {
            range.second = range.first + this->ga->data->k - 1;
        }
    }
    
    int b;
    
    do
    {
        b = range.first + rand() % (range.second - range.first + 1);
    } while (a == b);
    
    // Swap values at these two positions
    
    swap(this->data[a], this->data[b]);
}

double Chromosome::getCost()
{
    if (this->costCalculated)
    {
        return this->cost;
    }
    
    this->cost = 0;
    this->costCalculated = true;
        
    int n = this->ga->data->n;
    int p = this->ga->data->p;
    int k = this->ga->data->k;
    
    set<int> hubs;
    
	for (int i = 0; i < p; i++) {
		hubs.insert(this->data[i]);
	}
    
	int ptr = 0;
    
	vector< vector<int> > graph;
    
	for (int i = 0; i < n; i++)
    {
		if (hubs.find(i) != hubs.end())
        {
			vector<int> v;
            
			for (int j = 0; j < k; j++)
            {
				v.push_back(i);
			}
            
			graph.push_back(v);
		}
        else
        {
			vector<int> v;
            
			for (set<int>::iterator j = hubs.begin(); j != hubs.end(); ++j)
            {
				v.push_back(*j);
			}
            
			for (int ka = 0; ka < p; ka++)
            {
				for (int kk = ka+1; kk < p; kk++)
                {
                    if (this->ga->data->distances[v[kk]][i]
                            < this->ga->data->distances[v[ka]][i])
                    {
						swap(v[ka], v[kk]);
					}
				}
			}
            
			vector<int> vv;
            
			for (int j = 0; j < k; j++)
            {
				vv.push_back(v[this->data[n + ptr*p + j]]);
			}
            
			graph.push_back(vv);
            
			ptr++;
		}
	}
        
	for (int i = 0; i < n; i++)
    {
		for (int j = 0; j < n; j++)
        {
			double ijPrice = DBL_MAX;
            
			for (int ia = 0; ia < k; ia++)
            {
				for (int ja = 0; ja < k; ja++)
                {
                    ijPrice = min(ijPrice,
                                 this->ga->data->getTotalCost(i, graph[i][ia],
                                                              graph[j][ja], j));
				}	
			}
            
			if (ijPrice != DBL_MAX)
            {
				this->cost += ijPrice;
			}
			
		}
	}
    
    return this->cost;
}

bool Chromosome::sanityCheck()
{    
    set<int> vals;
    
    for (int i = 0; i < this->ga->data->n; ++i)
    {
        if (vals.insert(this->data[i]).second == false)
        {
            return false;
        }
    }
    
    for (int i = 0; i < this->ga->data->n - this->ga->data->p; ++i)
    {
        vals.clear();
        
        for (int j = this->ga->data->n + i * this->ga->data->p;
             j < this->ga->data->n + (i + 1) * this->ga->data->p; ++j)
        {
            if (vals.insert(this->data[j]).second == false)
            {
                return false;
            }
        }
    }
    
    return true;
}

pair<Chromosome*, Chromosome*> Chromosome::crossover(Chromosome* a,
                                                     Chromosome* b)
{
    pair<Chromosome*, Chromosome*> newChromosomes;
    
    newChromosomes.first = new Chromosome(a->ga);
    newChromosomes.second = new Chromosome(a->ga);

    if (a->ga->crossoverStrategy == CrossoverStrategy::ONE_POINT)
    {
        int pos = rand() % (a->size - 1) + 1;
        
        for (int i = 0; i < pos; ++i)
        {
            newChromosomes.first->data[i] = a->data[i];
            newChromosomes.second->data[i] = b->data[i];
        }
        
        for (int i = pos; i < a->size; ++i)
        {
            newChromosomes.first->data[i] = b->data[i];
            newChromosomes.second->data[i] = a->data[i];
        }
        
        assert(a->ga->duplicatesStrategy == DuplicatesStrategy::REGULAR);
        
        if (a->ga->duplicatesStrategy == DuplicatesStrategy::REGULAR)
        {
            pair<int, int> range = a->getRange(pos);
            
            fixDuplicatesRegular(newChromosomes, pos, range);
        }
    }
    else if (a->ga->crossoverStrategy == CrossoverStrategy::TWO_POINT)
    {
        int posA, posB;
        
        do
        {
            posA = rand() % a->size;
            posB = rand() % a->size;
        } while (posA == 0 && posB == a->size-1);
        
        if (posB < posA)
        {
            swap(posA, posB);
        }
        
        for (int i = 0; i < posA; ++i)
        {
            newChromosomes.first->data[i] = a->data[i];
            newChromosomes.second->data[i] = b->data[i];
        }

        for (int i = posA; i <= posB; ++i)
        {
            newChromosomes.first->data[i] = b->data[i];
            newChromosomes.second->data[i] = a->data[i];
        }

        
        for (int i = posB + 1; i < a->size; ++i)
        {
            newChromosomes.first->data[i] = a->data[i];
            newChromosomes.second->data[i] = b->data[i];
        }
        
        pair<int, int> rangeA = a->getRange(posA);
        pair<int, int> rangeB = a->getRange(posB);
        
        if (a->ga->duplicatesStrategy == DuplicatesStrategy::REGULAR)
        {            
            if (rangeA.first == rangeB.first)
            {
                fixDuplicatesRegular(newChromosomes, posA, rangeA);
            }
            else
            {
                fixDuplicatesRegular(newChromosomes, posA, rangeA);
                fixDuplicatesRegular(newChromosomes, posB+1, rangeB);
            }
        }
        else if (a->ga->duplicatesStrategy ==
                 DuplicatesStrategy::PARTIALLY_MATCHED)
        {
            if (rangeA.first == rangeB.first)
            {
                fixDuplicatesPartially(newChromosomes, posA, posB, rangeA);
            }
            else
            {
                fixDuplicatesPartially(newChromosomes, posA, rangeA.second,
                                       rangeA);
                fixDuplicatesPartially(newChromosomes, rangeB.first, posB,
                                       rangeB);
            }
        }
    }
    
    return newChromosomes;
}

void Chromosome::fixDuplicatesRegular(pair<Chromosome*, Chromosome*> newChr,
                                      int pos, pair<int, int> range)
{
    vector<int> swapA, swapB;
    
    for (int i = pos; i <= range.second; ++i)
    {
        for (int j = range.first; j < i; ++j)
        {
            if (newChr.first->data[i]
                == newChr.first->data[j])
            {
                swapA.push_back(j);
            }
            
            if (newChr.second->data[i]
                == newChr.second->data[j])
            {
                swapB.push_back(j);
            }
        }
    }
    
    for (int i = 0, l = (int)swapA.size(); i < l; ++i)
    {
        swap(newChr.first->data[swapA[i]],
             newChr.second->data[swapB[i]]);
    }
}

void Chromosome::fixDuplicatesPartially(pair<Chromosome*, Chromosome*> newChr,
                                        int posA, int posB, pair<int, int> range)
{
    vector<int> swapA, swapB;
    
    for (int i = range.first; i <= range.second; ++i)
    {
        for (int j = range.first; j < i; ++j)
        {
            if (newChr.first->data[i]
                == newChr.first->data[j])
            {
                if (posA <= i && i <= posB)
                {
                    swapA.push_back(j);
                }
                else
                {
                    swapA.push_back(i);
                }
            }
            
            if (newChr.second->data[i]
                == newChr.second->data[j])
            {
                if (posA <= i && i <= posB)
                {
                    swapB.push_back(j);
                }
                else
                {
                    swapB.push_back(i);
                }
            }
        }
    }
    
    for (int i = 0, l = (int)swapA.size(); i < l; ++i)
    {
        swap(newChr.first->data[swapA[i]],
             newChr.second->data[swapB[i]]);
    }
}