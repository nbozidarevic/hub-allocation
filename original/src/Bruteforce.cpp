#include <cstdio>
#include <cfloat>
#include <vector>

#include "Bruteforce.h"

using namespace std;

Bruteforce::Bruteforce(Data* data)
{
    this->data = data;
    this->size = this->data->p
                 + this->data->k * (this->data->n - this->data->p);
    
    this->cost = DBL_MAX;
    
    this->solution = new int[size];
    this->currentSolution = new int[size];
    this->hubs = new int[this->data->p];
}

Bruteforce::~Bruteforce()
{
    delete [] this->solution;
    delete [] this->currentSolution;
    delete [] this->hubs;
}

void Bruteforce::run()
{
    this->startTime = clock();
    
    chooseValue(0);
    
    this->endTime = clock();
    
    printf("Ukupno vreme izvrsavanja: %.3fs\n",
           (float)(this->endTime - this->startTime) / CLOCKS_PER_SEC);
    printf("Optimalno resenje: %.3lf\n", this->cost);
    
    for (int i = 0; i < this->size; i++)
    {
        printf("%d ", this->solution[i]);
    }
    
    printf("\n");
}

void Bruteforce::chooseValue(int pos)
{
    if (pos == size)
    {
        this->checkSolution();
        
        return;
    }
    
	if (pos < this->data->p)
    {
		int prev = (pos == 0) ? 0 : this->currentSolution[pos-1] + 1;
        
		for (int i = prev; i < this->data->n-this->data->p+pos+1; ++i)
        {
			this->currentSolution[pos] = i;
			this->chooseValue(pos+1);
		}
        
		return;
	}
    
	if (pos == this->data->p)
    {
		for (int i = 0; i < this->data->p; ++i)
        {
			this->hubs[i] = this->currentSolution[i];
		}
	}
    
    int innerPos = pos - this->data->p;
    
	int prev = (innerPos % this->data->k == 0)
                ? -1 : this->currentSolution[pos-1];
    
	for (int i = 0; i < this->data->p; ++i)
    {
		if (this->hubs[i] <= prev)
        {
			continue;
        }
        
        if (this->data->p-i-1 < this->data->k-innerPos-1)
        {
            break;
        }
        
		this->currentSolution[pos] = this->hubs[i];
		this->chooseValue(pos+1);
	}
}

void Bruteforce::checkSolution()
{    
	int ptrHubs = 0;
	int ptrNonhubs = 0;
    
	vector< vector<int> > conns;
        
	for (int i = 0; i < this->data->n; i++)
    {
		if (ptrHubs < this->data->p && this->currentSolution[ptrHubs] == i)
        {
			vector<int> v;
            
			for (int j = 0; j < this->data->k; j++)
            {
				v.push_back(i);
            }
            
			conns.push_back(v);
            
			ptrHubs++;
		}
        else
        {
			vector<int> v;
            
			for (int j = this->data->p + ptrNonhubs*this->data->k;
                 j < this->data->p + (ptrNonhubs+1)*this->data->k; j++)
            {
				v.push_back(this->currentSolution[j]);
			}
            
			conns.push_back(v);
            
			ptrNonhubs++;
		}
	}
    
	double tmpPrice = 0;
    
	for (int i = 0; i < this->data->n; i++)
    {
		for (int j = 0; j < this->data->n; j++)
        {
			double tmp = DBL_MAX;
            
			for (int ih = 0; ih < this->data->k; ih++)
				for (int jh = 0; jh < this->data->k; jh++)
                {
					tmp = min(tmp, this->data->getTotalCost(
                                    i, conns[i][ih],
                                    conns[j][jh], j));
				}
            
			if (tmp != DBL_MAX)
            {
				tmpPrice += tmp;
			}
		}
	}
    
	if (tmpPrice < this->cost)
    {
		this->cost = tmpPrice;
        
		for (int i = 0; i < this->size; i++)
        {
			this->solution[i] = this->currentSolution[i];
		}
	}
}